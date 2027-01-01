import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import SculptureToolbar from '../../src/sculpture-designer/SculptureToolbar'
import { blank } from '../../src/sculpture-designer/persistence'
import * as api from '../../src/sculpture-designer/api'

const mockPermissions = ['sculpture:read']
jest.mock('../../src/auth', () => ({useAuth: () => ({permissions:mockPermissions})}))
jest.mock('../../src/sculpture-designer/api')
const design = {id:'one',name:'Globe',revision:1,configuration:blank,description:'A globe',
  createdAt:'2027-01-01',updatedAt:'2027-01-01',createdBy:'artist',updatedBy:'artist'}

beforeEach(() => {
  mockPermissions.splice(1)
  jest.clearAllMocks()
})

it('reports invalid preferences and prevents saving without blocking workspace navigation',() => {
  mockPermissions.push('sculpture:create')
  const fabrication = {...defaults,output:{...defaults.output,margin:NaN}}
  render(<SculptureToolbar configuration={{...blank,fabrication}} load={jest.fn()} invalid={false} switchTo={jest.fn()}/>)
  expect(screen.getByText('Save')).toBeDisabled()
  expect(screen.getByText('Export & Print')).toBeEnabled()
})

it('searches the shared library and opens a fresh copy for readers', async () => {
  const user = userEvent.setup()
  const load = jest.fn()
  jest.mocked(api.listDesigns).mockResolvedValue([design])
  jest.mocked(api.openDesign).mockResolvedValue(design)
  render(<SculptureToolbar load={load} configuration={blank} invalid={false}/>)
  await user.click(screen.getByText('Open'))
  const search = await screen.findByLabelText('Search sculptures')
  await user.type(search,'cube')
  expect(screen.getByText('No matching sculptures.')).toBeVisible()
  await user.clear(search)
  await user.click(screen.getByText('Globe'))
  expect(load).toHaveBeenCalledWith(blank)
  expect(screen.queryByText('Save')).toBeNull()
  expect(screen.queryByText('Delete')).toBeNull()
})

it('keeps the editor open on conflict and confirms before deleting', async () => {
  mockPermissions.push('sculpture:create','sculpture:update','sculpture:delete')
  const user = userEvent.setup()
  jest.mocked(api.saveDesign).mockRejectedValueOnce(new Error('Duplicate name')).mockResolvedValue(design)
  jest.mocked(api.deleteDesign).mockResolvedValue(undefined)
  render(<SculptureToolbar load={jest.fn()} configuration={blank} invalid={false}/>)
  await user.click(screen.getByText('Save'))
  await user.type(screen.getByLabelText('Name'),'Globe')
  const dialog = within(screen.getByRole('dialog'))
  await user.click(dialog.getByText('Save'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Duplicate name')
  await user.click(dialog.getByText('Save'))
  expect(await screen.findByText('Globe')).toBeVisible()
  await user.click(screen.getByText('Delete'))
  expect(api.deleteDesign).not.toHaveBeenCalled()
  await user.click(within(screen.getByRole('dialog')).getByText('Delete'))
  expect(api.deleteDesign).toHaveBeenCalledWith(design)
})
