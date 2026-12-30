import type { Baseline, Column, Model, Table } from './types'
import { validate } from './validation'

type Definition = { name: string, type: string, initial: string, nullable: boolean, unique: boolean }
type Operation =
  | { action: 'create', columns: Definition[], primary: string[] }
  | { action: 'add', column: Definition }
  | { action: 'dropColumn' | 'unique', name: string }
  | { action: 'type' | 'default', name: string, value: string }
  | { action: 'nullable', name: string, value: boolean }
  | { action: 'primary', names: string[] }
  | { action: 'dropKey' | 'dropForeign', name: string }
  | { action: 'foreign', name: string, parent: string, field: string }

export type Change = {
  kind: 'Added' | 'Removed' | 'Modified' | 'Relationship'
  table: string
  detail: string
  operation?: Operation
  risk?: string
}

export type Comparison = { changes: Change[], warnings: string[], errors: string[], schema?: string }

const primary = (t: Table) => t.columns.filter(c => c.primary).map(c => c.name)
const equal = (a: string[], b: string[]) => JSON.stringify(a) === JSON.stringify(b)

function index(model: Model) {
  const { fields, issues } = validate(model)
  const tables = new Map(model.tables.map(t => [t.name, t]))
  const unique = new Set(model.relationships.filter(l => l.cardinality === '1:1').map(l => l.target))
  const links = new Map<string, { name: string, table: string, parent: string, field: string, cardinality: string }>()
  for (const link of model.relationships) {
    const a = fields.get(link.source)
    const b = fields.get(link.target)
    if (!a || !b) continue
    const edge = { name: b.column.name, table: b.table.name, parent: a.table.name, field: a.column.name }
    links.set(JSON.stringify([edge, link.cardinality === 'M:N']), { ...edge, cardinality: link.cardinality })
  }
  function definition(column: Column): Definition {
    const { table, type, initial } = fields.get(column.id)!
    return {
      name: column.name, type: type || column.dataType, initial, nullable: column.nullable,
      unique: (column.unique || unique.has(column.id)) && !(column.primary && primary(table).length === 1),
    }
  }
  return { tables, links, issues, definition }
}

export function compareSchemas(base: Baseline, desired: Model): Comparison {
  const before = index(base.model)
  const after = index(desired)
  const changes: Change[] = []
  const warnings = [...base.warnings]
  const errors = [...base.errors]
  for (const issue of after.issues) {
    const message = (issue.table ? issue.table.name + ' · ' : '') + issue.message
    if (issue.severity === 'Error') errors.push(message)
    else if (!issue.message.includes('junction table')) warnings.push(message)
  }
  const metadata = new Map(base.source?.map(t => [t.name, t]))
  function drop(table: string, kind: 'p' | 'u' | 'f', names: string[], parent?: string, field?: string): Operation | undefined {
    const matches = metadata.get(table)?.constraints.filter(k =>
      k.kind === kind && equal(k.columns, names) && (!parent || (k.target === parent && k.field === field)))
    const name = matches?.length === 1 && matches[0].name
    if (!name || /[\r\n\0]/.test(name)) return
    return { action: kind === 'f' ? 'dropForeign' : 'dropKey', name }
  }
  const removed = [...before.tables.keys()].filter(name => !after.tables.has(name))
  const added = [...after.tables.keys()].filter(name => !before.tables.has(name))
  if (removed.length && added.length) warnings.push('Possible table rename. Review added and removed tables together.')
  for (const table of removed) changes.push({ kind: 'Removed', table, detail: 'Entire table. Review dependencies and data retention manually.' })
  for (const [table, next] of after.tables) {
    const prev = before.tables.get(table)
    const keys = primary(next)
    if (!prev) {
      const descriptions = next.columns.map(c => {
        const def = after.definition(c)
        return [c.name, def.type, c.primary && 'PK', def.unique && 'UNIQUE', !c.nullable && 'NOT NULL',
          def.initial && 'DEFAULT ' + def.initial].filter(Boolean).join(' ')
      })
      changes.push({ kind: 'Added', table, detail: 'New table · ' + descriptions.join(', '),
        operation: { action: 'create', columns: next.columns.map(after.definition), primary: keys } })
      continue
    }
    const old = new Map(prev.columns.map(c => [c.name, c]))
    const missing = prev.columns.filter(c => !next.columns.some(n => n.name === c.name))
    const rename = missing.length && next.columns.some(c => !old.has(c.name))
    if (rename) warnings.push(table + ' · Possible column rename. Confirm the mapping before moving data.')
    for (const c of missing) {
      changes.push({ kind: 'Removed', table, detail: c.name + ' · ' + c.dataType,
        risk: rename ? 'Possible rename' : 'Deletes column data and dependent constraints',
        operation: rename ? undefined : { action: 'dropColumn', name: c.name } })
    }
    const previousKeys = primary(prev)
    if (!equal(previousKeys, keys)) {
      const linked = [...before.links.values()].some(l => l.parent === table && previousKeys.includes(l.field))
      const operation = previousKeys.length ? drop(table, 'p', previousKeys) : { action: 'primary' as const, names: keys }
      changes.push({ kind: 'Modified', table, detail: 'Primary key · ' + (previousKeys.join(', ') || 'none') + ' → ' + (keys.join(', ') || 'none'),
        operation: previousKeys.length && (linked || keys.length) ? undefined : operation,
        risk: previousKeys.length ? 'Removes key protection' : 'Requires unique non-null values' })
    }
    for (const c of next.columns) {
      const name = c.name
      const prior = old.get(name)
      const current = after.definition(c)
      if (!prior) {
        changes.push({ kind: 'Added', table, detail: name + ' · ' + current.type + (c.nullable ? ' NULL' : ' NOT NULL') +
          (current.unique ? ' UNIQUE' : '') + (current.initial ? ' DEFAULT ' + current.initial : ''),
          risk: !c.nullable && !current.initial ? 'Existing rows require a backfill' : undefined,
          operation: { action: 'add', column: current } })
        continue
      }
      const original = before.definition(prior)
      function modify(detail: string, operation?: Operation, risk?: string) {
        changes.push({ kind: 'Modified', table, detail: name + ' · ' + detail, operation, risk })
      }
      const meta = metadata.get(table)?.columns.find(col => col.name === name)
      const unknown = meta?.hasDefault && !meta.defaultValue
      if (original.type !== current.type) {
        const linked = [...before.links.values()].some(l => (l.table === table && l.name === name) || (l.parent === table && l.field === name))
        modify(original.type + ' → ' + current.type, linked || unknown || original.initial ? undefined :
          { action: 'type', name, value: current.type }, 'Conversion may lose data or require USING')
      }
      if (prior.nullable !== c.nullable) modify(c.nullable ? 'NOT NULL → nullable' : 'Nullable → NOT NULL',
        { action: 'nullable', name, value: c.nullable }, c.nullable ? 'Relaxes null protection' : 'Requires no null values')
      if (unknown) modify('Stored default or generated expression is unavailable')
      else if (original.initial !== current.initial) modify('Default ' + (original.initial || 'none') + ' → ' + (current.initial || 'none'),
        original.type === current.type ? { action: 'default', name, value: current.initial } : undefined,
        original.initial ? 'Changes defaults for future rows' : undefined)
      if (original.unique !== current.unique) {
        const linked = [...before.links.values()].some(l => l.parent === table && l.field === name)
        if (current.unique) modify('Add UNIQUE', { action: 'unique', name }, 'Requires unique values')
        else modify('Remove UNIQUE', linked ? undefined : drop(table, 'u', [name]), 'Removes uniqueness protection')
      }
    }
  }
  for (const [id, link] of new Map([...before.links, ...after.links])) {
    const old = before.links.get(id)
    const next = after.links.get(id)
    if (old?.cardinality === next?.cardinality) continue
    const { name, table, parent, field } = link
    const detail = name + ' → ' + parent + '.' + field + ' · ' + (old?.cardinality ?? 'none') + ' → ' + (next?.cardinality ?? 'none')
    const manual = link.cardinality === 'M:N' || !after.tables.has(table) || !after.tables.has(parent)
    if (old && next) {
      changes.push({ kind: 'Relationship', table, detail: detail + ' · Review target uniqueness.' })
    } else changes.push({ kind: 'Relationship', table, detail,
      operation: manual ? undefined : old ? drop(table, 'f', [name], parent, field) : { action: 'foreign', name, parent, field },
      risk: old ? 'Removes referential protection' : before.tables.has(table) ? 'Existing rows must satisfy the foreign key' : undefined })
  }
  return { changes, errors, warnings: [...new Set(warnings)], schema: base.schema }
}
