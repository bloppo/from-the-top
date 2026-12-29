import { render, screen, within } from '@testing-library/react'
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
const behavior = { ...project, id: 'b', parentId: 'a', kind: 'behavior', name: 'ApplyMove' }
const event = { ...project, id: 'ev', parentId: 'a', kind: 'event', name: 'Moved' }
const tree = [project, domain, context, aggregate, behavior, event]

it('links behaviors to local events and protects referenced targets', async () => {
  const user = userEvent.setup()
  respond([...tree, { ...event, id: 'other', parentId: 'another', name: 'External' }])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'ApplyMove' }))
  await user.click(button('Edit'))
  expect(screen.queryByLabelText('External')).toBeNull()
  await user.click(screen.getByLabelText('Moved'))
  respond({ ...behavior, links: ['ev'] })
  await user.click(button('Save changes'))
  expect(JSON.parse(String(fetchApi.mock.calls.at(-1)?.[1]?.body))).toMatchObject({ links: ['ev'] })
  const panel = (await screen.findByText('Relationships')).parentElement!
  await user.click(within(panel).getByRole('button', { name: 'Moved' }))
  expect(button('Delete')).toBeDisabled()
  expect(screen.getByText('Referenced by')).toBeVisible()
})

it('adds a typed output without leaving the behavior', async () => {
  const user = userEvent.setup()
  respond(tree)
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'ApplyMove' }))
  await user.click(button('New parameter'))
  await user.type(screen.getByLabelText('Name'), 'legal')
  await user.selectOptions(screen.getByLabelText('Direction'), 'Output')
  await user.selectOptions(screen.getByLabelText('Data type'), 'Boolean')
  const field = { name: 'legal', parentId: 'b', kind: 'parameter', direction: 'Output', dataType: 'Boolean' }
  respond({ ...project, ...field, id: 'f' })
  await user.click(button('Create parameter'))
  expect(within(await screen.findByRole('table')).getByText('Output')).toBeVisible()
  expect(JSON.parse(String(fetchApi.mock.calls.at(-1)?.[1]?.body))).toMatchObject(field)
})
