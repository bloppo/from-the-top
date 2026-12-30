import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { request } from '../../src/er-designer/api'
import ModelImportDialog from '../../src/er-designer/ModelImportDialog'
import { modelJSON } from '../../src/er-designer/modelExport'

jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))

const source = { name: 'Shop', id: 'shop', revision: 4, description: 'Sales',
  tables: [{ name: 'Items', id: 'items', x: 20, y: 30, columns: [] }], relationships: [] }

function backup(text: string) {
  return Object.assign(new File([text], 'model.json', { type: 'application/json' }), { text: async () => text })
}

beforeEach(() => jest.resetAllMocks())

it('reviews locally, blocks name conflicts and imports only the selected diagram', async () => {
  const user = userEvent.setup()
  const saved = jest.fn()
  render(<ModelImportDialog models={[source]} saved={saved} close={jest.fn()}/>)
  await user.upload(screen.getByLabelText(/ER model backup/), backup(modelJSON(source)))
  expect(await screen.findByText(/Tables 1/)).toBeVisible()
  const submit = screen.getByText('Import as new model')
  expect(submit).toBeDisabled()
  await user.type(screen.getByLabelText('New model name'), ' restored')
  expect(request).not.toHaveBeenCalled()
  jest.mocked(request).mockResolvedValueOnce({ id: 'fresh' })
  await user.click(submit)
  expect(request).toHaveBeenCalledWith('POST', 'import', {
    name: 'Shop restored', description: 'Sales', tables: source.tables, relationships: [],
  })
  expect(saved).toHaveBeenCalledWith({ id: 'fresh' })
})

it('discards previous preview when a replacement is invalid', async () => {
  const user = userEvent.setup()
  render(<ModelImportDialog models={[]} saved={jest.fn()} close={jest.fn()}/>)
  const input = screen.getByLabelText(/ER model backup/)
  await user.upload(input, backup(modelJSON(source)))
  await screen.findByText(/Tables 1/)
  await user.upload(input, backup('oops'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid JSON')
  expect(screen.queryByText(/Tables 1/)).toBeNull()
  expect(screen.getByText('Import as new model')).toBeDisabled()
  expect(request).not.toHaveBeenCalled()
})

it('creates empty diagrams with their documentation', async () => {
  const user = userEvent.setup()
  render(<ModelImportDialog models={[]} saved={jest.fn()} close={jest.fn()}/>)
  await user.upload(screen.getByLabelText(/ER model backup/), backup(modelJSON({ ...source, tables: [] })))
  await screen.findByText(/Tables 0/)
  await user.click(screen.getByText('Import as new model'))
  expect(request).toHaveBeenCalledWith('POST', '', { name: 'Shop', description: 'Sales' })
})

it('duplicates the selected revision and preserves the form on server conflict', async () => {
  const user = userEvent.setup()
  const saved = jest.fn()
  render(<ModelImportDialog models={[source]} source={source} saved={saved} close={jest.fn()}/>)
  jest.mocked(request).mockRejectedValueOnce(new Error('Name in use'))
  await user.click(screen.getByText('Create copy'))
  expect(request).toHaveBeenCalledWith('POST', 'shop/history/4/duplicate', { name: 'Shop copy' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Name in use')
  expect(screen.getByLabelText('New model name')).toHaveValue('Shop copy')
  expect(saved).not.toHaveBeenCalled()
})
