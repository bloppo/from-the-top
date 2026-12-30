import { validate } from '../../src/er-designer/validation'
import type { Model } from '../../src/er-designer/types'

const field = { id: 'a', name: 'id', dataType: 'INTEGER', primary: true, unique: false, nullable: false, defaultValue: '' }
const table = { id: 't', name: 'Items', columns: [field], x: 0, y: 0 }
const model: Model = { id: 'm', revision: 1, name: 'Demo', tables: [table], relationships: [] }

it.each([
  ['DATE', '2026-02-29'], ['VARCHAR(2)', 'abc'], ['SMALLINT', '32768'],
  ['INTEGER', '1 + 1'], ['DECIMAL(4,2)', '100'], ['BOOLEAN', 'maybe'], ['UUID', '123'],
  ['TEXT NOT NULL', ''], ['NUMERIC(1,3)', ''],
])('rejects %s with default %s', (dataType, defaultValue) => {
  const columns = [{ ...field, dataType, defaultValue }]
  expect(validate({ ...model, tables: [{ ...table, columns }] }).issues[0].severity).toBe('Error')
})

it('reports duplicate identifiers and points to their tables', () => {
  const duplicate = { ...table, id: 'b', name: 'items', columns: [field, { ...field, id: 'c' }] }
  const { issues } = validate({ ...model, tables: [table, duplicate] })
  expect(issues.filter(i => i.table === duplicate && i.message.includes('Duplicate'))).toHaveLength(2)
})

it('warns when an apparent foreign key is unlinked and a primary key is missing', () => {
  const columns = [{ ...field, name: 'customer_id', primary: false }]
  expect(validate({ ...model, tables: [{ ...table, columns }] }).issues.map(i => i.severity)).toEqual(['Warning', 'Warning'])
})

it('rejects unresolved links and incompatible types', () => {
  const columns = [field, { ...field, id: 'b', name: 'parent', primary: false, dataType: 'UUID' }]
  const { issues } = validate({ ...model, tables: [{ ...table, columns }], relationships: [
    { id: 'l', source: 'a', target: 'b', cardinality: '1:N' },
    { id: 'm', source: 'missing', target: 'a', cardinality: 'M:N' },
  ] })
  expect(issues.map(i => i.severity)).toEqual(['Error', 'Error'])
})
