/** @jest-environment node */
import type { Model } from '../../src/domain-designer/types'
import { importDomain } from '../../src/er-designer/domainImport'
import { generateSQL } from '../../src/er-designer/sqlGenerator'

function make(kind: Model['kind'], id: string, parentId: string, extra: Partial<Model> = {}): Model {
  return { id, name: id, kind, parentId, description: id + ' description', createdAt: '', updatedAt: '', ...extra }
}
const base = [
  make('project', 'Cards', ''), make('domain', 'Games', 'Cards'), make('context', 'Play', 'Games'),
  make('aggregate', 'Session', 'Play'), make('entity', 'Game', 'Session'),
  make('attribute', 'gameId', 'Game', { dataType: 'UUID', identifier: true }),
]
const ref = (id: string, owner: string, typeId: string, extra: Partial<Model> = {}) =>
  make('attribute', id, owner, { dataType: 'Custom', typeId, ...extra })

it('maps forward references, repeated targets, unique references and self references', () => {
  const records = [...base, ref('dealer', 'Game', 'Hand', { unique: true, required: true }),
    ref('player', 'Game', 'Hand'), ref('priorGameId', 'Game', 'Game'),
    make('entity', 'Hand', 'Session'), make('attribute', 'key', 'Hand', { identifier: true, dataType: 'Integer' })]
  const original = JSON.stringify(records)
  const { model, errors } = importDomain(records, 'Cards')
  expect(errors).toEqual([])
  expect(model.tables[0].columns[1]).toMatchObject({ name: 'dealerId', dataType: 'INTEGER', nullable: false })
  expect(model.relationships.map(r => r.cardinality)).toEqual(['1:1', '1:N', '1:N'])
  expect(model.relationships[0].source).toBe(model.tables[1].columns[0].id)
  expect(model.tables[0].x).not.toBe(model.tables[1].x)
  expect(generateSQL(model).sql).toContain('FOREIGN KEY ("priorGameId") REFERENCES "Game" ("gameId")')
  expect(JSON.stringify(records)).toEqual(original)
})

it('flattens nested optional objects, preserving field documentation, enum values and defaults', () => {
  const result = importDomain([...base, ref('next', 'Game', 'Card'),
    make('valueObject', 'Card', 'Play'), ref('face', 'Card', 'Face', { required: true }),
    make('valueObject', 'Face', 'Play'), make('attribute', 'rank', 'Face', {
      dataType: 'Enum', enumValues: ['ace', 'king'], required: true, defaultValue: 'ace',
    })], 'Cards')
  expect(result.errors).toEqual([])
  expect(result.model.tables[0].columns[1]).toMatchObject({
    name: 'nextFaceRank', dataType: 'TEXT', nullable: true, defaultValue: 'ace',
    description: expect.stringContaining('rank description'), businessDefinition: 'Allowed values: ace, king',
  })
})

it('isolates projects and contexts and detects duplicate table names across contexts', () => {
  const records = [...base, make('context', 'History', 'Games'), make('aggregate', 'Archive', 'History'),
    make('entity', 'Other', 'Archive', { name: 'game' }),
    make('attribute', 'otherId', 'Other', { dataType: 'UUID', identifier: true })]
  expect(importDomain(records, 'Cards').errors.join()).toMatch(/duplicate/i)
  expect(importDomain(records, 'Cards', 'Play').model.tables.map(t => t.name)).toEqual(['Game'])
  expect(importDomain(records, 'OtherProject', 'Play').errors).toHaveLength(1)
  expect(importDomain([...records, ref('old', 'Game', 'Other')], 'Cards').errors.join()).toMatch(/incompatible/)
})

it('rejects missing identifiers, unresolved types, duplicate columns and recursive value objects', () => {
  expect(importDomain(base.slice(0, -1), 'Cards').errors.join()).toMatch(/identifier/)
  expect(importDomain([...base, ref('unknown', 'Game', 'missing')], 'Cards').errors.join()).toMatch(/missing/)
  expect(importDomain([...base, ref('game', 'Game', 'Game')], 'Cards').errors.join()).toMatch(/duplicate/i)
  const cycle = [...base, ref('card', 'Game', 'Card'), make('valueObject', 'Card', 'Play'), ref('again', 'Card', 'Card')]
  expect(importDomain(cycle, 'Cards').errors.join()).toMatch(/Circular/)
})
