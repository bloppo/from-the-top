import { sampleRecords } from '../../src/domain-designer/previewData'
import type { BackendField, PreviewResource } from '../../src/domain-designer/types'

const field: BackendField = { name: 'key', type: 'UUID', required: true, identifier: true, unique: true }
const root: PreviewResource = { name: 'Game', title: 'Games', kind: 'root', route: '/api/games', fields: [field] }

it('generates stable, distinct, typed samples with nested value objects', () => {
  const position: PreviewResource = { ...root, name: 'Position', kind: 'type', fields: [
    { ...field, type: 'Integer', name: 'row' },
  ] }
  const game = { ...root, fields: [field, { ...field, type: 'Custom', name: 'start', target: 'Position' }] }
  const rows = sampleRecords(game, [game, position])
  expect(rows).toHaveLength(3)
  expect(rows[0].data.start).toEqual({ row: 1 })
  expect(new Set(rows.map(row => row.data.key)).size).toBe(3)
  expect(sampleRecords(game, [game, position])).toEqual(rows)
})

it('bounds recursive models and respects limited unique fields', () => {
  const cycle = { ...root, fields: [{ ...field, type: 'Custom', target: 'Game' }] }
  expect(sampleRecords(cycle, [cycle])).toEqual([])
  const limited = { ...root, fields: [{ ...field, type: 'Enum', values: ['red', 'black'] }] }
  expect(sampleRecords(limited, [limited])).toHaveLength(2)
})
