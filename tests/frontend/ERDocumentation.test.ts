import { dictionary, documentation, statistics } from '../../src/er-designer/documentationGenerator'
import { csv } from '../../src/er-designer/dictionaryExport'
import type { Model } from '../../src/er-designer/types'

const model: Model = {
  id: 'shop', name: 'Commerce', revision: 7, description: '<script>alert(1)</script>',
  tables: ['Customers','Orders'].map((name, i) => ({
    id: name, name, x: 0, y: 0, columns: [{ name: 'customer_id', id: name + '_id', primary: !i, unique: false,
      nullable: !!i, dataType: 'UUID', defaultValue: '', description: '=1+1', businessDefinition: 'Account | number' }],
  })),
  relationships: [{ id: 'r', source: 'Customers_id', target: 'Orders_id', cardinality: '1:1', description: 'Latest order' }],
}

it('includes derived keys and counts documentation independently of schema validity', () => {
  const { rows } = dictionary(model)
  expect(rows[1].keys).toBe('FK UQ')
  expect(statistics(model, rows)).toEqual({ Tables: 2, Columns: 2, 'Primary keys': 1, 'Foreign keys': 1, Relationships: 1, Coverage: '50%' })
})

it('escapes report text and includes version, relationships and warnings', () => {
  const html = documentation(model, 'html')
  expect(html).not.toContain('<script>')
  expect(html).toContain('&lt;script&gt;')
  const md = documentation(model, 'md')
  expect(md).toContain('Account \\| number')
  for (const report of [html, md]) {
    expect(report).toContain('Version 7')
    expect(report).toContain('Latest order')
    expect(report).toContain('No primary key defined.')
  }
})

it('exports only selected rows and protects spreadsheet formulas', () => {
  const text = csv(dictionary(model).rows.slice(1))
  expect(text.charCodeAt(0)).toBe(0xfeff)
  expect(text).toContain("'=1+1")
  expect(text.trim().split('\r\n')).toHaveLength(2)
  expect(text).toContain('"Orders"')
  expect(text).not.toContain('"Customers"')
})
