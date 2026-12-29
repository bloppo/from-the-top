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

it('creates and links all three levels and protects parents', async () => {
  const user = userEvent.setup()
  respond([])
  render(<Page8 />)
  expect(await screen.findByText('No projects yet')).toBeVisible()
  for (const [label, model] of [['project', project], ['domain', domain], ['bounded context', context]] as const) {
    respond(model, 201)
    await user.click(button('New ' + label))
    await user.type(screen.getByLabelText('Name'), model.name)
    if (label === 'bounded context') await user.type(screen.getByLabelText('Responsibilities'), 'Take orders')
    await user.click(button('Create ' + label))
    expect(await screen.findByRole('heading', { name: model.name })).toBeVisible()
    const options = fetchApi.mock.calls.at(-1)?.[1]
    expect(options?.method).toBe('POST')
    expect(JSON.parse(String(options?.body))).toMatchObject({ parentId: model.parentId, kind: model.kind, name: model.name })
  }
  expect(screen.getByText('Take orders')).toBeVisible()
  await user.click(button('Back to Sales'))
  expect(button('Delete')).toBeDisabled()
  await user.click(button('Collapse Sales'))
  expect(within(screen.getByRole('navigation')).queryByText('Ordering')).toBeNull()
  await user.click(button('Expand Sales'))
  expect(within(screen.getByRole('navigation')).getByText('Ordering')).toBeVisible()
})

it('preserves the form on a conflict, updates the project and confirms deletion', async () => {
  const user = userEvent.setup()
  respond([project])
  respond({ error: 'Name in use' }, 409)
  respond({ ...project, name: 'Retail' })
  respond(null, 204)
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Retail')
  await user.click(button('Save changes'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Name in use')
  expect(screen.getByLabelText('Name')).toHaveValue('Retail')
  await user.click(button('Save changes'))
  expect(await screen.findByRole('heading', { name: 'Retail' })).toBeVisible()
  expect(fetchApi).toHaveBeenLastCalledWith('/api/domain-designer/p', expect.objectContaining({ method: 'PUT' }))
  await user.click(button('Delete'))
  await user.click(button('Cancel'))
  expect(fetchApi).toHaveBeenCalledTimes(3)
  await user.click(button('Delete'))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('No projects yet')).toBeVisible()
  expect(fetchApi).toHaveBeenLastCalledWith('/api/domain-designer/p', { method: 'DELETE' })
})

it('retries load failures and lets readers switch projects without write controls', async () => {
  mockPermissions = ['designer:read']
  const user = userEvent.setup()
  respond({}, 503)
  respond([project, domain, context, { ...project, name: 'Other', id: 'other' }])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Retry' }))
  expect(await screen.findByText('Read only')).toBeVisible()
  expect(screen.queryByRole('button', { name: /New |Edit|Delete/ })).toBeNull()
  await user.selectOptions(screen.getByLabelText('Project'), 'other')
  expect(screen.getByRole('heading', { name: 'Other' })).toBeVisible()
  expect(screen.queryByText('Sales')).toBeNull()
})
