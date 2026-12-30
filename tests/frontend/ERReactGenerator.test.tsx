import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { generateReact } from '../../src/er-designer/reactGenerator'
import { generateTypeScript } from '../../src/er-designer/typescriptGenerator'
import { parseSQL } from '../../src/er-designer/sqlParser'

const { model } = parseSQL(`
  CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE orders (tenant INTEGER, code TEXT, customer_id INTEGER NOT NULL REFERENCES customers(id),
    paid BOOLEAN NOT NULL, total DECIMAL(8,2) NOT NULL, notes JSONB, created DATE DEFAULT CURRENT_DATE, PRIMARY KEY(tenant, code));
  CREATE TABLE logs (details TEXT);
`)

function compile() {
  const files = [...generateTypeScript(model), ...generateReact(model)]
  const dir = mkdtempSync(join(process.cwd(), '.er-ui-'))
  const compiler = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
  try {
    for (const f of files) writeFileSync(join(dir, f.filename), f.content)
    const result = spawnSync(process.execPath, [compiler, '--ignoreConfig', '--strict', '--noUncheckedIndexedAccess',
      '--jsx', 'react-jsx', '--skipLibCheck', '--module', 'commonjs', '--target', 'ES2022', ...files.map(f => f.filename)],
    { cwd: dir, encoding: 'utf8', windowsHide: true })
    if (result.status !== 0) throw new Error(result.stdout + result.stderr)
    return jest.requireActual(join(dir, 'OrdersPage.js')).default
  } finally {
    for (const f of files) {
      rmSync(join(dir, f.filename), { force: true })
      rmSync(join(dir, f.filename.replace(/\.tsx?$/, '.js')), { force: true })
    }
    rmdirSync(dir)
  }
}

const OrdersPage = compile()
const row = { tenant: 3, code: 'A/B', customer_id: 9, paid: false, total: '12.50', notes: null, created: '2026-12-30' }
const grants = ['orders:read','orders:create','orders:update','orders:delete','customers:read']
const mockFetch = jest.mocked(globalThis.fetch)
const response = (data: unknown, status = 200) => ({ ok: status < 400, status, json: async () => data }) as Response
beforeEach(() => mockFetch.mockReset())
afterEach(() => jest.restoreAllMocks())

it('denies missing read access and hides unauthorized actions', async () => {
  const { rerender } = render(<OrdersPage permissions={[]}/>)
  expect(screen.getByRole('alert')).toHaveTextContent('Access denied')
  expect(mockFetch).not.toHaveBeenCalled()
  mockFetch.mockResolvedValue(response([row]))
  rerender(<OrdersPage permissions={['orders:read']}/>)
  await screen.findByText('A/B')
  for (const name of ['Create','Edit','Delete']) expect(screen.queryByText(name)).toBeNull()
})

it('searches locally and sends sorting, filters and pagination to the API', async () => {
  const user = userEvent.setup()
  mockFetch.mockResolvedValue(response(Array(26).fill(row)))
  render(<OrdersPage permissions={grants}/>)
  await user.click(await screen.findByRole('button', { name: 'total' }))
  await waitFor(() => expect(String(mockFetch.mock.calls.at(-1)?.[0])).toContain('sort=total&direction=asc'))
  await user.click(screen.getByText('Next'))
  await waitFor(() => expect(String(mockFetch.mock.calls.at(-1)?.[0])).toContain('offset=25'))
  await user.type(screen.getByRole('searchbox'), 'Missing')
  expect(screen.getByText('No matches on this page.')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Filter column'), 'code')
  await user.type(screen.getByLabelText('Exact value'), 'A/B')
  await user.click(screen.getByText('Apply filter'))
  await waitFor(() => expect(String(mockFetch.mock.calls.at(-1)?.[0])).toContain('filter=code&value=A%2FB'))
})

it('creates typed records from a relationship dropdown and respects null and default modes', async () => {
  const user = userEvent.setup()
  mockFetch.mockResolvedValueOnce(response([])).mockResolvedValueOnce(response([{ id: 9, name: 'Ada' }]))
    .mockResolvedValueOnce(response(row, 201)).mockResolvedValueOnce(response([row]))
  render(<OrdersPage permissions={grants}/>)
  await screen.findByText('No records.')
  await user.click(screen.getByText('Create'))
  const form = within(screen.getByRole('dialog'))
  await form.findByText(/Ada/)
  await user.type(form.getByLabelText('tenant'), '3')
  await user.type(form.getByLabelText('code'), 'A/B')
  await user.selectOptions(form.getByLabelText('customer_id'), '9')
  await user.type(form.getByLabelText('total'), '12.50')
  await user.click(form.getByText('Save'))
  await screen.findByText('A/B')
  expect(mockFetch.mock.calls[1][0]).toBe('/api/customers?limit=100&offset=0')
  const [url, options] = mockFetch.mock.calls[2]
  expect(url).toBe('/api/orders')
  expect(options?.method).toBe('POST')
  expect(JSON.parse(options?.body as string)).toEqual({ tenant: 3, code: 'A/B', total: '12.50', paid: false, customer_id: 9, notes: null })
})

it('loads composite keys, patches only changes and keeps the dialog open on validation errors', async () => {
  const user = userEvent.setup()
  mockFetch.mockResolvedValueOnce(response([row])).mockResolvedValueOnce(response(row))
    .mockResolvedValueOnce(response({ error: 'Invalid change' }, 400))
    .mockResolvedValueOnce(response(row)).mockResolvedValueOnce(response([row]))
  render(<OrdersPage permissions={['orders:read','orders:update']}/>)
  await user.click(await screen.findByText('Edit'))
  const form = within(await screen.findByRole('dialog'))
  expect(form.queryByLabelText('tenant')).toBeNull()
  expect(mockFetch.mock.calls[1][0]).toBe('/api/orders/key/3/A%2FB')
  await user.click(form.getByLabelText('paid'))
  await user.click(form.getByText('Save'))
  await form.findByText('Invalid change')
  expect(mockFetch.mock.calls[2][1]).toMatchObject({ method: 'PATCH', body: '{"paid":true}' })
  await user.click(form.getByText('Save'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(mockFetch).toHaveBeenCalledTimes(5)
})

it('confirms deletion and reloads the page', async () => {
  const user = userEvent.setup()
  jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  mockFetch.mockResolvedValueOnce(response([row])).mockResolvedValueOnce(response(null, 204)).mockResolvedValueOnce(response([]))
  render(<OrdersPage permissions={grants}/>)
  await user.click(await screen.findByText('Delete'))
  expect(mockFetch).toHaveBeenCalledTimes(1)
  await user.click(screen.getByText('Delete'))
  await screen.findByText('No records.')
  expect(mockFetch.mock.calls[1][1]?.method).toBe('DELETE')
})
