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


jest.mock('../../src/domain-designer/DocumentationDiagram', () => () => null)

it('searches the current project, keeps references navigable and supports printing for readers', async () => {
  const user = userEvent.setup()
  const print = jest.spyOn(window, 'print').mockImplementation(() => {})
  mockPermissions = ['designer:read']
  respond([project, domain, context, { ...project, id: 'other', name: 'Library' }])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Documentation' }))
  const nav = await screen.findByRole('navigation', { name: 'Documentation contents' })
  const article = screen.getByRole('article')
  expect(within(article).getByText('Ordering', { selector: 'h3' })).toBeVisible()
  expect(within(article).getByRole('link', { name: 'Domain Sales' })).toHaveAttribute('href', '#record-d')
  await user.type(within(nav).getByRole('searchbox'), 'take orders')
  expect(within(nav).getByRole('link', { name: /Ordering/ })).toHaveAttribute('href', '#record-c')
  await user.click(button('Print / PDF'))
  expect(print).toHaveBeenCalled()
  print.mockRestore()
  await user.selectOptions(screen.getByLabelText('Project'), 'other')
  expect(screen.getByText('No definitions yet.')).toBeVisible()
  expect(screen.queryByText('Ordering')).toBeNull()
  expect(fetchApi).toHaveBeenCalledTimes(1)
})
