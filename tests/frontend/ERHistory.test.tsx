import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HistoryDialog from '../../src/er-designer/HistoryDialog'
import { request } from '../../src/er-designer/api'

jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))
const old = { id: 'shop', name: 'Store', revision: 1, tables: [], relationships: [] }
const model = { ...old, revision: 2, tables: [{ id: 't', name: 'Items', columns: [], x: 0, y: 0 }] }
const versions = [2, 1].map(revision => ({ revision, name: 'Store', label: 'Release ' + revision, notes: 'Reviewed', actor: 'Artist', createdAt: 1 }))

function setup(permissions: string[]) {
  const user = userEvent.setup()
  const saved = jest.fn()
  jest.mocked(request).mockReset().mockResolvedValueOnce(versions)
  render(<HistoryDialog model={model} permissions={permissions} saved={saved} close={jest.fn()}/>)
  return { user, saved }
}

it('lets readers compare versions without write actions', async () => {
  const { user } = setup(['erd:read'])
  jest.mocked(request).mockResolvedValueOnce(old)
  await user.click(await screen.findByText(/v1 · Release 1/))
  expect(await screen.findByText(/Removed · Items/)).toBeVisible()
  expect(screen.queryByText('Restore version')).toBeNull()
  expect(screen.queryByText('Duplicate')).toBeNull()
  expect(screen.queryByText('New snapshot')).toBeNull()
})

it('submits a snapshot with the current revision and notes', async () => {
  const { user, saved } = setup(['erd:update'])
  jest.mocked(request).mockResolvedValueOnce({ ...model, revision: 3 })
  await screen.findByText(/v2 · Release/)
  await user.click(screen.getByText('New snapshot'))
  await user.type(screen.getByLabelText('Snapshot name'), 'Release')
  await user.type(screen.getByLabelText('Notes (optional)'), 'Ready')
  await user.click(screen.getByText('Save snapshot'))
  expect(request).toHaveBeenLastCalledWith('POST', 'shop/history', { revision: 2, label: 'Release', notes: 'Ready' })
  expect(saved).toHaveBeenCalledWith({ ...model, revision: 3 })
})

it('disables restoration when deletion would exceed permissions', async () => {
  const { user } = setup(['erd:update'])
  jest.mocked(request).mockResolvedValueOnce(old)
  await user.click(await screen.findByText(/v1 · Release 1/))
  expect(await screen.findByText('Restore version')).toBeDisabled()
})

it('requires confirmation before restoring and reports a conflicting edit', async () => {
  const { user, saved } = setup(['erd:update','erd:delete'])
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  jest.mocked(request).mockResolvedValueOnce(old).mockRejectedValueOnce(new Error('Model changed.'))
  await user.click(await screen.findByText(/v1 · Release 1/))
  await user.click(await screen.findByText('Restore version'))
  expect(request).toHaveBeenCalledTimes(2)
  await user.click(screen.getByText('Restore version'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Model changed.')
  expect(saved).not.toHaveBeenCalled()
  confirm.mockRestore()
})
