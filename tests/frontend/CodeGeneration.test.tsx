import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page8 from '../../src/Page8'
import { authenticatedFetch } from '../../src/auth'

let mockPermissions: string[]
jest.mock('../../src/auth', () => ({
  useAuth: () => ({ permissions: mockPermissions }),
  authenticatedFetch: jest.fn(),
}))
const fetchApi = jest.mocked(authenticatedFetch)
const timestamp = '2026-01-01T00:00:00Z'
const project = { id: 'p', name: 'Shop', parentId: '', kind: 'project', description: '', createdAt: timestamp, updatedAt: timestamp }
const domain = { ...project, id: 'd', name: 'Sales', parentId: 'p', kind: 'domain', classification: 'Core' }
const context = { ...project, id: 'c', name: 'Ordering', parentId: 'd', kind: 'context', responsibilities: 'Take orders' }
const button = (name: string) => screen.getByRole('button', { name })
function respond(body: unknown, status = 200) {
  fetchApi.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body } as Response)
}

beforeEach(() => {
  fetchApi.mockReset()
  mockPermissions = ['designer:read', 'designer:create', 'designer:update', 'designer:delete']
})

const aggregate = { ...project, id: 'a', parentId: 'c', name: 'Cart', kind: 'aggregate' }
const root = { ...project, id: 'r', parentId: 'a', name: 'Order', kind: 'entity', rootFor: 'a' }

it('lets a reader preview and copy files without writing to the API', async () => {
  mockPermissions = ['designer:read']
  const user = userEvent.setup()
  respond([project, domain, context, aggregate, root, { ...project, id: 'other', name: 'Other' }])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Generate Code' }))
  expect(await screen.findByRole('button', { name: 'Download ZIP' })).toBeEnabled()
  expect(screen.getByRole('code')).toHaveTextContent('export class Order')
  await user.click(button('README.md'))
  await user.click(button('Copy'))
  expect(await navigator.clipboard.readText()).toBe(screen.getByRole('code').textContent)
  await user.selectOptions(screen.getByLabelText('Project'), 'other')
  expect(button('Download ZIP')).toBeDisabled()
  expect(screen.queryByRole('code')).toBeNull()
  expect(fetchApi).toHaveBeenCalledTimes(1)
})

it('blocks files for invalid models and opens validation for review', async () => {
  const user = userEvent.setup()
  respond([project, domain, context, aggregate, { ...root, rootFor: null }])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Generate Code' }))
  expect(await screen.findByText('Generation blocked')).toBeVisible()
  expect(button('Download ZIP')).toBeDisabled()
  expect(screen.queryByRole('code')).toBeNull()
  await user.click(button('Review validation'))
  expect(screen.getByText(/Aggregate requires exactly one root/)).toBeVisible()
})

it('previews a command handler with its behavior and explains incomplete implementations', async () => {
  const user = userEvent.setup()
  respond([project, domain, context, aggregate, root,
    { ...root, id: 'cmd', name: 'Buy', kind: 'command', links: ['b'], rootFor: null },
    { ...root, id: 'b', name: 'Charge', kind: 'behavior', links: ['r'], rootFor: null }])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Generate Code' }))
  await user.click(await screen.findByRole('button', { name: 'BuyHandler.ts' }))
  expect(screen.getByRole('code')).toHaveTextContent('runCharge: Charge')
  expect(screen.getByText(/throw until implemented/)).toBeVisible()
  await user.click(button('Buy.ts'))
  expect(screen.getByRole('code')).toHaveTextContent('export class Buy')
})

it('includes dependencies when selecting tests and removes dependent files when clearing configuration', async () => {
  const user = userEvent.setup()
  respond([project, domain, context, aggregate, root])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Generate Code' }))
  await user.click(await screen.findByLabelText('Backend configuration'))
  expect(screen.getByLabelText('Backend tests')).not.toBeChecked()
  expect(screen.queryByRole('button', { name: 'server.ts' })).toBeNull()
  expect(button('Order.ts')).toBeVisible()
  await user.click(screen.getByLabelText('Backend tests'))
  expect(screen.getByLabelText('Neo4j repositories')).toBeChecked()
  expect(screen.getByLabelText('Database migrations')).toBeChecked()
  await user.click(button('app.ts'))
  expect(screen.getByRole('code')).toHaveTextContent('/api/orders')
  expect(button('api.test.ts')).toBeVisible()
})

it('keeps React files and backend prerequisites in sync', async () => {
  const user = userEvent.setup()
  respond([project, domain, context, aggregate, root])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Generate Code' }))
  await user.click(await screen.findByLabelText('Express REST API'))
  expect(screen.getByLabelText('React frontend')).not.toBeChecked()
  expect(screen.getByLabelText('Tailwind styling')).not.toBeChecked()
  expect(screen.queryByRole('button', { name: 'App.tsx' })).toBeNull()
  await user.click(screen.getByLabelText('Frontend tests'))
  expect(screen.getByLabelText('React frontend')).toBeChecked()
  expect(screen.getByLabelText('Express REST API')).toBeChecked()
  await user.click(button('model.ts'))
  expect(screen.getByRole('code')).toHaveTextContent('/api/orders')
  expect(button('app.test.tsx')).toBeVisible()
})
