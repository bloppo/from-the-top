import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { request } from '../../src/er-designer/api'
import DeploymentHistoryDialog from '../../src/er-designer/DeploymentHistoryDialog'

jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))
const run = { id: 'abc', recordedAt: '2026-12-01T12:00:00Z', actor: 'artist', modelName: 'Store',
  modelId: 'one', revision: '3', database: 'sample', schema: 'shop', outcome: 'committed',
  durationMs: '45', statementCount: 1, errorMessage: null, hasBaseline: true }
const rows = { items: [run], more: false }
beforeEach(() => jest.resetAllMocks())

it('shows read-only SQL and checks drift against the latest successful deployment', async () => {
  const user = userEvent.setup()
  jest.mocked(request).mockResolvedValueOnce(rows)
    .mockResolvedValueOnce({ ...run, statements: ['CREATE TABLE "Order" (id INTEGER)'] })
    .mockResolvedValueOnce({ id: 'latest', recordedAt: run.recordedAt, changes: [
      { table: 'Order', kind: 'Column', change: 'Added', name: 'total' },
    ] })
  render(<DeploymentHistoryDialog close={jest.fn()}/>)
  await user.click(await screen.findByText('Details'))
  const sql = await screen.findByLabelText('Historical SQL')
  expect(sql).toHaveAttribute('readonly')
  expect(sql).toHaveValue('CREATE TABLE "Order" (id INTEGER);')
  expect(screen.getByText('45 ms')).toBeVisible()
  await user.click(screen.getByText('Check schema drift'))
  expect(await screen.findByText(/Order.total/)).toBeVisible()
  expect(screen.getByText(/latest$/)).toBeVisible()
  expect(request).toHaveBeenLastCalledWith('GET', 'deployment/runs/abc/drift')
  await user.click(screen.getByText('Back to history'))
  expect(screen.getByRole('cell', { name: 'Success' })).toBeVisible()
  expect(jest.mocked(request).mock.calls.every(([method]) => method === 'GET')).toBe(true)
})

it('paginates and resets to the first page on filter changes', async () => {
  const user = userEvent.setup()
  jest.mocked(request).mockResolvedValue({ ...rows, more: true })
  render(<DeploymentHistoryDialog close={jest.fn()}/>)
  await screen.findByText('Store')
  await user.click(screen.getByText('Next'))
  await screen.findByText('Store')
  expect(request).toHaveBeenLastCalledWith('GET', expect.stringContaining('offset=25'), undefined, expect.anything())
  await user.selectOptions(screen.getByLabelText('Deployment status'), 'failed')
  await user.type(screen.getByLabelText('Search deployments'), 'a & b')
  await screen.findByText('Store')
  expect(request).toHaveBeenLastCalledWith('GET', 'deployment/runs?search=a+%26+b&outcome=failed&offset=0',
    undefined, expect.anything())
  expect(screen.getByText('Previous')).toBeDisabled()
})

it('identifies legacy entries and distinguishes an uncertain outcome from success', async () => {
  const user = userEvent.setup()
  const item = { ...run, outcome: 'unknown', statements: null, durationMs: null, hasBaseline: false }
  jest.mocked(request).mockResolvedValueOnce({ items: [item], more: false }).mockResolvedValueOnce(item)
    .mockRejectedValueOnce(new Error('No available snapshot'))
  render(<DeploymentHistoryDialog close={jest.fn()}/>)
  await user.click(await screen.findByText('Details'))
  expect(await screen.findByText(/Commit unconfirmed/)).toBeVisible()
  expect(screen.getByText(/Older audit record/)).toBeVisible()
  expect(screen.queryByLabelText('Historical SQL')).toBeNull()
  await user.click(screen.getByText('Check schema drift'))
  expect(await screen.findByRole('alert')).toHaveTextContent('No available snapshot')
})
