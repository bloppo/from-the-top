import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page9 from '../../src/Page9'
import { request } from '../../src/er-designer/api'

const mockPermissions = ['erd:read']
jest.mock('../../src/auth', () => ({ useAuth: () => ({ permissions: mockPermissions }) }))
jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))
const model = { id: 'one', name: 'Commerce', tables: [], relationships: [], revision: 1 }

it('shows models without write controls for readers', async () => {
  jest.mocked(request).mockResolvedValueOnce([model])
  render(<Page9/>)
  expect(await screen.findByText('Commerce')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Compare' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'History' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Dictionary' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Documentation' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Code' })).toBeEnabled()
  expect(screen.queryByText('New model')).toBeNull()
  expect(screen.queryByText('+ Table')).toBeNull()
})

it('blocks export of empty diagrams and explains the problem', async () => {
  jest.mocked(request).mockResolvedValueOnce([model])
  const user = userEvent.setup()
  render(<Page9/>)
  await user.click(await screen.findByRole('button', { name: 'Generate SQL' }))
  expect(screen.getByText(/Add a table before generating SQL/)).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('creates and selects a new model', async () => {
  mockPermissions.push('erd:create')
  jest.mocked(request).mockResolvedValueOnce([]).mockResolvedValueOnce(model)
  const user = userEvent.setup()
  render(<Page9/>)
  await screen.findByText('No models available.')
  await user.click(screen.getByText('New model'))
  await user.type(screen.getByLabelText('Name'), 'Commerce')
  await user.click(screen.getByText('Save'))
  expect(await screen.findByText('Commerce')).toBeVisible()
  expect(request).toHaveBeenCalledWith('POST', '', { name: 'Commerce' })
})
