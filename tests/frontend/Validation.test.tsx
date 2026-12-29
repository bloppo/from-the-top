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

it('allows readers to filter and navigate without write controls', async () => {
  mockPermissions = ['designer:read']
  const user = userEvent.setup()
  respond([project, domain, context, aggregate])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Validation' }))
  expect(screen.getByText('75%')).toBeVisible()
  await user.click(button('Validate'))
  await user.click(button('Warnings'))
  expect(screen.getByRole('status')).toHaveTextContent('1 of 5 findings')
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
  await user.click(button('Go to item'))
  expect(screen.getByRole('heading', { name: 'Cart' })).toBeVisible()
  expect(fetchApi).toHaveBeenCalledTimes(1)
})

it('rechecks the project after an authorized edit', async () => {
  const user = userEvent.setup()
  respond([project])
  respond({ ...project, description: 'Online retail' })
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Validation' }))
  expect(screen.getByText('100%')).toBeVisible()
  await user.click(button('Suggestions'))
  await user.click(button('Edit'))
  const dialog = within(screen.getByRole('dialog'))
  await user.type(dialog.getByLabelText('Description'), 'Online retail')
  await user.click(dialog.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('No findings for this project.')).toBeVisible()
  expect(fetchApi).toHaveBeenLastCalledWith('/api/domain-designer/p', expect.objectContaining({ method: 'PUT' }))
})
