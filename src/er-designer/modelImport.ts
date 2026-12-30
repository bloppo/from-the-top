import type { Column, Link, Model } from './types'

export const fileLimit = 100000

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function record(value: unknown): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value), 'Invalid model record.')
  return value as Record<string, unknown>
}

function documentation(value: Record<string, unknown>, key: 'description' | 'businessDefinition' = 'description') {
  const text = value[key]
  if (text === undefined) return {}
  check(typeof text === 'string' && text.length <= 1000 && !text.includes('\0'), 'Invalid ' + key + '.')
  return { [key]: text }
}

function nameOf(raw: unknown) {
  check(typeof raw === 'string' && raw.trim() && raw.length <= 80, 'Names must contain 1 to 80 characters.')
  return raw.trim()
}

// Validate the saved diagram format independently of PostgreSQL generation.
// A valid backup can include unfinished tables and non-PostgreSQL types.
export function parseModel(text: string): Model {
  let data: unknown
  try { data = JSON.parse(text) } catch { throw new Error('Invalid JSON. Choose an ER model backup.') }
  const input = record(data)
  check(input.format === 'er-model' && input.version === 1, 'Unsupported ER model backup format or version.')
  const name = nameOf(input.name)
  const ids = new Set<string>()
  const columns = new Map<string, Column>()
  function identify(item: Record<string, unknown>) {
    const id = item.id
    check(typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id) && !ids.has(id), 'Invalid or duplicate diagram ID.')
    ids.add(id)
    return id
  }
  function named<T>(items: unknown, read: (item: Record<string, unknown>, id: string, name: string) => T) {
    check(Array.isArray(items), 'Expected an array of tables or columns.')
    const names = new Set<string>()
    return items.map(raw => {
      const item = record(raw)
      const label = nameOf(item.name)
      check(!names.has(label.toLowerCase()), 'Duplicate table or column name. Please check ' + label + '.')
      names.add(label.toLowerCase())
      return read(item, identify(item), label)
    })
  }
  const tables = named(input.tables, (table, id, name) => {
    const { x, y } = table
    check(typeof x === 'number' && typeof y === 'number' && Math.abs(x) <= 100000 && Math.abs(y) <= 100000,
      'Invalid coordinates for ' + name + '.')
    const fields = named(table.columns, (field, id, name) => {
      const { dataType, primary, nullable, unique, defaultValue } = field
      check(typeof dataType === 'string' && /^[A-Z][A-Z0-9_ () ,]{0,39}$/.test(dataType) &&
        typeof primary === 'boolean' && typeof nullable === 'boolean' && typeof unique === 'boolean' &&
        !(primary && nullable) && typeof defaultValue === 'string' && defaultValue.length <= 200,
      'Invalid definition for column ' + name + '.')
      const column = { id, name, dataType, primary, nullable, unique, defaultValue,
        ...documentation(field), ...documentation(field, 'businessDefinition') }
      columns.set(id, column)
      return column
    })
    return { id, name, x, y, columns: fields, ...documentation(table) }
  })
  check(Array.isArray(input.relationships), 'Expected a list of relationships.')
  const pairs = new Set<string>()
  const relationships = input.relationships.map((raw): Link => {
    const link = record(raw)
    const { source, target, cardinality } = link
    check(typeof source === 'string' && typeof target === 'string' && source !== target &&
      (cardinality === '1:1' || cardinality === '1:N' || cardinality === 'M:N'), 'Invalid relationship.')
    const a = columns.get(source), b = columns.get(target)
    check(a && b && (a.primary || a.unique) && (cardinality === 'M:N' ? b.primary || b.unique : a.dataType === b.dataType),
      'Relationship references missing or incompatible columns.')
    const pair = [source, target].sort().join(':')
    check(!pairs.has(pair), 'Duplicate relationship.')
    pairs.add(pair)
    return { id: identify(link), source, target, cardinality, ...documentation(link) }
  })
  const diagram = { tables, relationships, ...documentation(input) }
  check(new Blob([JSON.stringify(diagram)]).size <= 90000, 'This model exceeds the 90 KB diagram limit.')
  return { ...diagram, name, id: '', revision: 0 }
}
