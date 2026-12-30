import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadModels } from '../../src/domain-designer/api'
import { request } from '../../src/er-designer/api'
import DomainImportDialog from '../../src/er-designer/DomainImportDialog'
import type { Model } from '../../src/domain-designer/types'

jest.mock('../../src/domain-designer/api', () => ({ loadModels: jest.fn() }))
jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))
jest.mock('../../src/er-designer/erLayout', () => ({ arrange: (m: unknown) => m }))

const records: Model[] = [
  ['project', 'Blackjack', ''], ['domain', 'Games', 'Blackjack'], ['context', 'TablePlay', 'Games'],
  ['aggregate', 'Session', 'TablePlay'], ['entity', 'Hand', 'Session'], ['attribute', 'handId', 'Hand'],
  ['project', 'Empty', ''],
].map(([kind, name, parentId]) => ({
  id: name, name, parentId, kind: kind as Model['kind'], description: name, createdAt: '', updatedAt: '',
  ...(kind === 'attribute' ? { dataType: 'UUID' as const, identifier: true } : {}),
}))

beforeEach(() => {
  jest.resetAllMocks()
  jest.mocked(loadModels).mockResolvedValue(records)
})

it('previews without writing, handles conflicts and submits only the independent diagram', async () => {
  const user = userEvent.setup()
  const saved = jest.fn()
  render(<DomainImportDialog models={[{ id: 'existing', name: 'blackjack', revision: 1, tables: [], relationships: [] }]}
    close={jest.fn()} saved={saved}/>)
  const select = await screen.findByLabelText('Domain project')
  await user.selectOptions(select, 'Blackjack')
  expect(screen.getByText(/Tables 1/)).toBeVisible()
  const create = screen.getByText('Create ER model')
  expect(create).toBeDisabled()
  await user.selectOptions(screen.getByLabelText('Bounded context'), 'TablePlay')
  expect(screen.getByLabelText('New ER model name')).toHaveValue('TablePlay')
  expect(request).not.toHaveBeenCalled()
  jest.mocked(request).mockResolvedValueOnce({ id: 'fresh' })
  await user.click(create)
  expect(request).toHaveBeenCalledWith('POST', 'import', {
    name: 'TablePlay', description: 'TablePlay', relationships: [], tables: [expect.objectContaining({ name: 'Hand' })],
  })
  expect(saved).toHaveBeenCalledWith({ id: 'fresh' })
})

it('retries loading and clears a valid preview when switching to an empty project', async () => {
  const user = userEvent.setup()
  jest.mocked(loadModels).mockRejectedValueOnce(new Error('Offline'))
  render(<DomainImportDialog models={[]} close={jest.fn()} saved={jest.fn()}/>)
  await user.click(await screen.findByText('Retry'))
  const select = await screen.findByLabelText('Domain project')
  await user.selectOptions(select, 'Blackjack')
  expect(screen.getByText('Create ER model')).toBeEnabled()
  await user.selectOptions(select, 'Empty')
  expect(screen.getByText(/No entities/)).toBeVisible()
  expect(screen.getByText('Create ER model')).toBeDisabled()
  expect(request).not.toHaveBeenCalled()
})
