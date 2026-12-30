import { generateSQL } from '../../src/er-designer/sqlGenerator'
import type { Model } from '../../src/er-designer/types'

function example(): Model {
  return {
    id: 'm', name: 'Shop', revision: 1,
    tables: ['Items', 'Orders'].map(name => ({
      id: name, name, x: 0, y: 0,
      columns: ['id','ref'].map(key => ({ id: name + key, name: key, dataType: 'UUID',
        primary: key === 'id', unique: false, nullable: key === 'ref', defaultValue: '' })),
    })),
    relationships: [{ id: 'l', source: 'Ordersid', target: 'Itemsref', cardinality: '1:1' }],
  }
}

it('adds cyclic references after base tables and makes one-to-one targets unique', () => {
  const model = example()
  model.relationships.push({ id: 'second', source: 'Itemsid', target: 'Ordersref', cardinality: '1:N' })
  const { sql } = generateSQL(model)
  expect(sql).toContain('"ref" UUID UNIQUE')
  expect(sql).toContain('FOREIGN KEY ("ref") REFERENCES "Items" ("id")')
  expect(sql.indexOf('ALTER TABLE')).toBeGreaterThan(sql.lastIndexOf('CREATE TABLE'))
})

it('creates a junction table without mutating the model', () => {
  const model = example()
  model.relationships[0] = { id: 'link', source: 'Ordersid', target: 'Itemsid', cardinality: 'M:N' }
  const { sql } = generateSQL(model)
  expect(sql).toContain('CREATE TABLE "Orders_Items"')
  expect(sql).toContain('PRIMARY KEY ("source_id", "target_id")')
  expect(model.tables).toHaveLength(2)
})

it('quotes identifiers and treats text defaults as literals', () => {
  const model = example()
  model.tables[1].name = 'Order"List'
  Object.assign(model.tables[1].columns[1], { dataType: 'TEXT', defaultValue: "O'Brien" })
  const { sql } = generateSQL(model)
  expect(sql).toContain('"Order""List"')
  expect(sql).toContain("DEFAULT E'O''Brien'")
})

it('blocks the entire script if a type or default is unsafe', () => {
  const model = example()
  model.tables[0].columns[0].defaultValue = 'x); SELECT 1;'
  expect(generateSQL(model).sql).toBe('')
})
