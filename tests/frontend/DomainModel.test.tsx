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
const root = { ...project, id: 'r', parentId: 'a', name: 'Order', kind: 'entity', rootFor: 'a' }
const entity = { ...root, id: 'e', name: 'Item', rootFor: null }
const value = { ...project, id: 'v', parentId: 'c', name: 'Price', kind: 'valueObject' }

async function open(name: string) {
  const user = userEvent.setup()
  respond([project, domain, context, aggregate, root, entity, value])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name }))
  return user
}

it('changes the root and protects the new root while siblings exist', async () => {
  const user = await open('Item')
  await user.click(button('Edit'))
  await user.click(screen.getByLabelText(/Make this entity/))
  respond({ ...entity, rootFor: 'a' })
  await user.click(button('Save changes'))
  expect(await screen.findByText('Aggregate root')).toBeVisible()
  expect(button('Delete')).toBeDisabled()
  await user.click(button('Order'))
  expect(button('Delete')).toBeEnabled()
})

it('adds and removes typed attributes without leaving the entity', async () => {
  const user = await open('Item')
  await user.click(button('New attribute'))
  await user.type(screen.getByLabelText('Name'), 'cost')
  await user.selectOptions(screen.getByLabelText('Data type'), 'Custom')
  await user.selectOptions(screen.getByLabelText('Model type'), 'v')
  respond({ ...project, id: 'field', kind: 'attribute', parentId: 'e', name: 'cost', dataType: 'Custom', typeId: 'v' })
  await user.click(button('Create attribute'))
  expect(within(await screen.findByRole('table')).getByText('Price')).toBeVisible()
  expect(JSON.parse(String(fetchApi.mock.calls.at(-1)?.[1]?.body))).toMatchObject({ typeId: 'v', parentId: 'e' })
  await user.click(button('Delete cost'))
  respond(null, 204)
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('No attributes yet.')).toBeVisible()
})

it('hides identity for value objects', async () => {
  const user = await open('Price')
  await user.click(button('New attribute'))
  expect(screen.getByLabelText('Required')).toBeVisible()
  expect(screen.queryByLabelText('Identifier')).toBeNull()
})
