import { strFromU8, unzipSync } from 'fflate'
import { modelArchive, modelJSON } from '../../src/er-designer/modelExport'
import { parseModel } from '../../src/er-designer/modelImport'
import type { Model } from '../../src/er-designer/types'

const column = { name: 'id', dataType: 'INTEGER', primary: true, nullable: false, unique: false, defaultValue: '3' }
const model: Model = {
  id: 'original', revision: 5, name: '../Shop', description: 'Café',
  tables: [
    { id: 'a', name: 'Customer', x: -10, y: 15.5, description: 'Clients',
      columns: [{ ...column, id: 'pk', description: 'Key', businessDefinition: 'Customer number' }] },
    { id: 'b', name: 'Order', x: 400, y: 20, columns: [{ ...column, id: 'fk', primary: false }] },
  ],
  relationships: [{ id: 'link', source: 'pk', target: 'fk', cardinality: '1:N', description: 'Orders by customer' }],
}

it('round trips layout, documentation, constraints and links without server identity', () => {
  const text = modelJSON(model)
  expect(JSON.parse(text)).not.toHaveProperty('id')
  expect(JSON.parse(text)).not.toHaveProperty('revision')
  expect(parseModel(text)).toEqual({ ...model, id: '', revision: 0 })
})

it('keeps distinct, safe ZIP entries for names that sanitize identically', () => {
  const models = [model, { ...model, name: '/Shop' }]
  const entries = unzipSync(modelArchive(models))
  expect(Object.keys(entries)).toEqual(['1-er-_Shop.json', '2-er-_Shop.json'])
  expect(Object.values(entries).map(data => parseModel(strFromU8(data)).name)).toEqual(models.map(m => m.name))
})

it('rejects corrupt files, invalid identifiers, broken references and unsupported versions', () => {
  expect(() => parseModel('{')).toThrow(/Invalid JSON/)
  const base = JSON.parse(modelJSON(model))
  for (const changes of [
    { version: 2 }, { tables: null }, { tables: [base.tables[0], base.tables[0]] },
    { relationships: [{ ...base.relationships[0], source: 'other' }] },
    { relationships: [{ ...base.relationships[0], id: 'pk' }] },
    { description: 'x'.repeat(1001) },
  ]) expect(() => parseModel(JSON.stringify({ ...base, ...changes }))).toThrow()
})
