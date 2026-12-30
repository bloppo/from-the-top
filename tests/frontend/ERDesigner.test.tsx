/** @jest-environment node */
import { arrange, width } from '../../src/er-designer/erLayout'
import { editDiagram } from '../../src/er-designer/TableDialog'
import type { Model } from '../../src/er-designer/types'

const model: Model = {
  id: 'test', name: 'Orders', revision: 1,
  tables: ['Customers', 'Orders'].map(name => ({
    id: name, name, x: 0, y: 0,
    columns: [{ id: name + '_id', name: 'id', dataType: 'UUID', primary: true, nullable: false, unique: false, defaultValue: '' }],
  })),
  relationships: [{ id: 'link', source: 'Customers_id', target: 'Orders_id', cardinality: '1:1' }],
}

it('lays out linked tables without overlap or changing the saved model', () => {
  const [a,b] = arrange(model).tables
  expect(b.x - a.x).toBeGreaterThan(width)
  expect(model.tables[1].x).toBe(0)
})

it('preserves links when renaming a column', () => {
  const table = model.tables[0]
  const data = new FormData()
  data.set('name', 'customer_id')
  data.set('dataType', 'uuid')
  data.set('primary', 'on')
  const result = editDiagram(model, { kind: 'column', table, column: table.columns[0] }, data)
  expect(result.tables[0].columns[0]).toEqual({ ...table.columns[0], name: 'customer_id' })
  expect(result.relationships).toEqual(model.relationships)
})
