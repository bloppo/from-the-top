import type { Editor, Link, Model } from './types'

// Translate a table, column or relationship form into a single diagram revision.
export function editDiagram(model: Model, editor: Editor, data: FormData): Model {
  const field = (key: string) => {
    const value = data.get(key)
    return typeof value === 'string' ? value.trim() : ''
  }
  const name = field('name')
  const description = field('description') || undefined
  const details = description ? { description } : {}
  if (editor.kind === 'link') {
    const link = { id: editor.link.id || crypto.randomUUID(), source: field('source'), target: field('target'),
      cardinality: field('cardinality') as Link['cardinality'], ...details }
    return { ...model, relationships: editor.link.id ? model.relationships.map(l => l.id === link.id ? link : l) : [...model.relationships, link] }
  }
  if (editor.kind === 'model') return { ...model, name, description }
  if (editor.kind === 'table' && !editor.table) {
    const x = Math.max(-368, ...model.tables.map(t => t.x)) + 400
    return { ...model, tables: [...model.tables, { id: crypto.randomUUID(), name, columns: [], x, y: 32, ...details }] }
  }
  return { ...model, tables: model.tables.map(table => {
    if (table !== editor.table) return table
    if (editor.kind !== 'column') return { ...table, name, description }
    const column = { id: editor.column?.id || crypto.randomUUID(), name, dataType: field('dataType').toUpperCase(),
      primary: data.has('primary'), unique: data.has('unique'), nullable: data.has('nullable'), defaultValue: field('defaultValue'),
      ...details, businessDefinition: field('businessDefinition') || undefined }
    return { ...table, columns: editor.column ? table.columns.map(c => c.id === column.id ? column : c) : [...table.columns, column] }
  }) }
}
