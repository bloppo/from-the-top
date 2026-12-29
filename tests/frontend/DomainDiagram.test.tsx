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


jest.mock('../../src/domain-designer/diagramLayout', () => ({
  width: 216, height: 88, arrange: () => ({ c: { x: 0, y: 0 } }),
}))

jest.mock('@xyflow/react', () => ({
  ReactFlowProvider: ({ children }: { children: React.ReactNode }) => children,
  useReactFlow: () => ({ fitView: jest.fn() }),
  MarkerType: { ArrowClosed: 'arrow' },
  ReactFlow: ({ nodes }: { nodes: { id: string }[] }) => <div data-testid="canvas">{nodes.length} cards</div>,
}))

it('switches views, filters cards and saves shared layout positions', async () => {
  const user = userEvent.setup()
  respond([project, domain, context])
  const point = { id: context.id, x: 22, y: 55 }
  respond([point])
  respond(null, 204)
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Context Map' }))
  expect(await screen.findByTestId('canvas')).toHaveTextContent('1 cards')
  await user.click(button('Bounded context'))
  expect(screen.queryByTestId('canvas')).toBeNull()
  await user.click(button('Bounded context'))
  await user.click(button('Save layout'))
  expect(await screen.findByText('Layout saved.')).toBeVisible()
  expect(fetchApi).toHaveBeenLastCalledWith('/api/domain-designer/layouts/p/contexts',
    expect.objectContaining({ method: 'PUT', body: JSON.stringify({ positions: [point] }) }))
  await user.click(button('Hierarchy'))
  expect(screen.getByRole('heading', { name: 'Shop' })).toBeVisible()
})

it('lets readers explore without saving', async () => {
  mockPermissions = ['designer:read']
  const user = userEvent.setup()
  respond([project, domain, context])
  respond([])
  render(<Page8 />)
  await user.click(await screen.findByRole('button', { name: 'Domain Model' }))
  expect(await screen.findByTestId('canvas')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Save layout' })).toBeNull()
})
