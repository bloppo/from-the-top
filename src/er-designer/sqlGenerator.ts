import type { Model } from './types'
import { validate } from './validation'

export const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"'
const create = (name: string, rows: string[]) =>
  'CREATE TABLE ' + quote(name) + ' (\n  ' + rows.join(',\n  ') + '\n);'

export function generateSQL(model: Model) {
  const { fields, issues } = validate(model)
  if (issues.some(i => i.severity === 'Error')) return { issues, sql: '' }

  const unique = new Set(model.relationships.filter(l => l.cardinality === '1:1').map(l => l.target))
  const statements = model.tables.map(table => {
    const primary = table.columns.filter(c => c.primary)
    const rows = table.columns.map(column => {
      const { type, initial } = fields.get(column.id)!
      const distinct = (column.unique || unique.has(column.id)) && !(column.primary && primary.length === 1)
      return quote(column.name) + ' ' + type + (column.nullable ? '' : ' NOT NULL') +
        (distinct ? ' UNIQUE' : '') + (initial ? ' DEFAULT ' + initial : '')
    })
    if (primary.length) rows.push('PRIMARY KEY (' + primary.map(c => quote(c.name)).join(', ') + ')')
    return create(table.name, rows)
  })

  // Defer foreign keys until every base table exists, including cyclic references.
  const names = new Set(model.tables.map(t => t.name.toLowerCase()))
  for (const link of model.relationships) {
    const a = fields.get(link.source)!
    const b = fields.get(link.target)!
    const reference = (field: typeof a) => ' REFERENCES ' + quote(field.table.name) + ' (' + quote(field.column.name) + ')'
    if (link.cardinality === 'M:N') {
      const base = a.table.name + '_' + b.table.name
      let name = new Blob([base]).size <= 55 ? base : 'junction'
      const stem = name
      let suffix = 2
      while (names.has(name.toLowerCase())) name = stem + '_' + suffix++
      names.add(name.toLowerCase())
      statements.push(create(name, [
        '"source_id" ' + a.type + ' NOT NULL' + reference(a),
        '"target_id" ' + b.type + ' NOT NULL' + reference(b),
        'PRIMARY KEY ("source_id", "target_id")',
      ]))
    } else {
      statements.push('ALTER TABLE ' + quote(b.table.name) + ' ADD FOREIGN KEY (' + quote(b.column.name) + ')' + reference(a) + ';')
    }
  }
  return { issues, sql: statements.join('\n\n') + '\n' }
}
