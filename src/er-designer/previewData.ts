import { apiSpecs } from './apiGenerator'
import { clientConfig } from './apiClientGenerator'
import { formFields } from './formGenerator'
import type { Model } from './types'

export type Row = Record<string, unknown>
type Field = ReturnType<typeof formFields>[number]

export function sample(field: Field, index: number) {
  const date = new Date(Date.UTC(2026, 0, index)).toISOString().slice(0, 10)
  switch (field.kind) {
    case 'boolean': return index % 2 === 0
    case 'integer': case 'number': return index
    case 'bigint': case 'decimal': return String(index)
    case 'json': return { sample: index }
    case 'uuid': return '00000000-0000-4000-8000-' + String(index).padStart(12, '0')
    case 'date': return date
    case 'timestamp': return date + 'T12:00:00' + (field.zoned ? 'Z' : '')
    case 'time': return '12:00:' + String(index % 60).padStart(2, '0')
    default: return (field.name + ' ' + index).slice(-(field.maxLength || Infinity))
  }
}

export function previewData(model: Model) {
  const specs = apiSpecs(model)
  const tables = specs.map(spec => {
    const { list, names, grants } = clientConfig(spec)
    const fields = formFields(model, specs, spec, [])
    const rows: Row[] = Array.from({ length: 30 }, (_, i) =>
      Object.fromEntries(fields.map(field => [field.name, sample(field, i + 1)])))
    const unique = new Set(spec.table.columns.filter(c => c.unique ||
      model.relationships.some(link => link.cardinality === '1:1' && link.target === c.id)).map(c => c.name))
    return { path: list.path, columns: names, grants, fields, rows, unique, table: spec.table, next: 31 }
  })
  for (const table of tables) {
    for (const field of table.fields) {
      if (!('relation' in field)) continue
      const { path, key } = field.relation
      const parent = tables.find(t => t.path === path)!
      table.rows.forEach((row, i) => { row[field.name] = parent.rows[i][key] })
    }
  }
  return { tables, permissions: specs.flatMap(spec => spec.routes.map(r => r.permission)) }
}
