import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadModels } from '../../src/domain-designer/api'
import CodeGeneration from '../../src/er-designer/CodeGeneration'
import { downloadProject } from '../../src/er-designer/projectExport'
import type { Model } from '../../src/domain-designer/types'

jest.mock('../../src/domain-designer/api', () => ({ loadModels: jest.fn() }))
jest.mock('../../src/er-designer/projectExport', () => ({ downloadProject: jest.fn() }))
jest.mock('../../src/er-designer/erLayout', () => ({ arrange: (model: unknown) => model }))

const saved = { id: 'old', revision: 1, name: 'Saved', tables: [], relationships: [] }
const records: Model[] = [
  ['project', 'Cards', ''], ['domain', 'Games', 'Cards'], ['context', 'TablePlay', 'Games'],
  ['aggregate', 'Session', 'TablePlay'], ['entity', 'Hand', 'Session'], ['attribute', 'handId', 'Hand'],
].map(([kind, name, parentId]) => ({
  kind: kind as Model['kind'], name, parentId, id: name, description: name, createdAt: '', updatedAt: '',
  ...(kind === 'entity' ? { rootFor: 'Session' } : {}),
  ...(kind === 'attribute' ? { dataType: 'UUID' as const, identifier: true } : {}),
}))

it('keeps the application generator hidden without domain read access', () => {
  render(<CodeGeneration model={saved}/>)
  expect(screen.queryByText('Generate Application')).toBeNull()
  expect(loadModels).not.toHaveBeenCalled()
})

it('blocks mismatches, previews temporary mappings and downloads only on request', async () => {
  const user = userEvent.setup()
  jest.mocked(loadModels).mockResolvedValueOnce(records)
  render(<CodeGeneration model={saved} applicationModels={[saved]}/>)
  await user.click(screen.getByText('Generate Application'))
  await user.selectOptions(await screen.findByLabelText('Domain project'), 'Cards')
  const download = screen.getByText('Download Application ZIP')
  expect(download).toBeDisabled()
  await user.selectOptions(screen.getByLabelText('ER model'), 'Derive from domain (temporary)')
  await user.selectOptions(screen.getByLabelText('Bounded context'), 'TablePlay')
  expect(screen.getByText(/files ready for export/)).toBeVisible()
  expect(downloadProject).not.toHaveBeenCalled()
  await user.click(screen.getByLabelText('Mapping tests'))
  await user.click(download)
  expect(downloadProject).toHaveBeenCalledWith(expect.objectContaining({ errors: [] }), 'generated-application')
  const [app] = jest.mocked(downloadProject).mock.calls[0]
  expect(app.files['tests/mappings.test.ts']).toBeUndefined()
  expect(app.files['domain/aggregates/Hand.ts']).toContain('class Hand')
})
