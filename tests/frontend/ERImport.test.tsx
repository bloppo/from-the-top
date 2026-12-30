import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ImportDialog from '../../src/er-designer/ImportDialog'
import { request } from '../../src/er-designer/api'

jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))
jest.mock('../../src/er-designer/erLayout', () => ({ arrange: (value: unknown) => value }))

beforeEach(() => jest.clearAllMocks())

it('previews locally and submits only the diagram after confirmation', async () => {
  const user = userEvent.setup()
  const saved = jest.fn()
  render(<ImportDialog close={jest.fn()} saved={saved}/>)
  await user.type(screen.getByLabelText('New model name'), 'Shop')
  await user.type(screen.getByLabelText('PostgreSQL DDL'), 'CREATE TABLE items(id INTEGER PRIMARY KEY);')
  await user.click(screen.getByText('Preview'))
  expect(await screen.findByText(/Tables 1/)).toBeVisible()
  expect(request).not.toHaveBeenCalled()
  jest.mocked(request).mockResolvedValueOnce({ id: 'new' })
  await user.click(screen.getByText('Import model'))
  expect(request).toHaveBeenCalledWith('POST', 'import', { name: 'Shop', tables: expect.any(Array), relationships: [] })
  expect(saved).toHaveBeenCalledWith({ id: 'new' })
})

it('sends only selected schema and tables to preview', async () => {
  const user = userEvent.setup()
  jest.mocked(request).mockResolvedValueOnce([{ schema: 'public', name: 'orders' }, { schema: 'public', name: 'other' }])
    .mockResolvedValueOnce([])
  render(<ImportDialog close={jest.fn()} saved={jest.fn()}/>)
  await user.click(screen.getByText('PostgreSQL'))
  await user.click(await screen.findByLabelText('orders'))
  await user.click(screen.getByText('Preview'))
  expect(request).toHaveBeenLastCalledWith('POST', 'import/preview', { schema: 'public', tables: ['orders'] })
  expect(await screen.findByText('Import model')).toBeDisabled()
})
