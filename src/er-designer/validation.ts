import type { Column, Model, Table } from './types'

export type Issue = { severity: 'Error' | 'Warning', message: string, table?: Table }

function postgresType(raw: string) {
  const type = raw.trim().toUpperCase().replace(/\s*([(),])\s*/g, '$1')
    .replace(/^DECIMAL\b/, 'NUMERIC').replace(/^INT$/, 'INTEGER')
  if (['TEXT','INTEGER','BIGINT','SMALLINT','UUID','BOOLEAN','DATE','TIMESTAMP','TIMESTAMPTZ','NUMERIC','VARCHAR'].includes(type)) return type
  const size = /^VARCHAR\(([1-9]\d{0,7})\)$/.exec(type)
  if (size && Number(size[1]) <= 10485760) return type
  const decimal = /^NUMERIC\(([1-9]\d{0,3})(?:,(\d{1,4}))?\)$/.exec(type)
  if (decimal && +decimal[1] <= 1000 && Number(decimal[2] ?? 0) <= +decimal[1]) return type
}

function defaultSQL(column: Column, type: string) {
  const value = column.defaultValue.trim()
  if (!value) return ''
  if (value.includes('\0')) return
  if (type === 'TEXT' || type.startsWith('VARCHAR')) {
    const limit = Number(type.match(/\d+/)?.[0] ?? Infinity)
    if (Array.from(value).length <= limit) return "E'" + value.replaceAll('\\', '\\\\').replaceAll("'", "''") + "'"
    return
  }
  if (type === 'BOOLEAN') return /^(true|false)$/i.test(value) ? value.toUpperCase() : undefined
  if (type === 'UUID') {
    if (/^gen_random_uuid\(\)$/i.test(value)) return 'gen_random_uuid()'
    if (/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)) return "'" + value + "'"
    return
  }
  if (type === 'DATE' || type.startsWith('TIMESTAMP')) {
    if (type === 'DATE' && /^current_date$/i.test(value)) return 'CURRENT_DATE'
    if (type !== 'DATE' && /^(current_timestamp|now\(\))$/i.test(value)) return 'CURRENT_TIMESTAMP'
    const iso = value.replace(' ', 'T')
    if (!/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?Z?)?$/.test(iso) ||
      iso.startsWith('0000') || (type === 'DATE' && iso.length !== 10)) return
    const day = iso.slice(0, 10)
    if (Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day)) return "'" + iso + "'"
    return
  }
  if (type.startsWith('NUMERIC')) {
    if (!/^[+-]?\d+(\.\d+)?$/.test(value)) return
    const [precision, scale = 0] = type.match(/\d+/g)?.map(Number) ?? []
    const [whole, fraction = ''] = value.replace(/^[+-]?0*/, '').split('.')
    if (!precision || (whole.length <= precision - scale && fraction.length <= scale)) return value
    return
  }
  if (!/^[+-]?\d+$/.test(value)) return
  const bits = type === 'SMALLINT' ? 16 : type === 'INTEGER' ? 32 : 64
  if (BigInt.asIntN(bits, BigInt(value)) === BigInt(value)) return value
}

export function validate(model: Model) {
  const issues: Issue[] = []
  const fields = new Map<string, { table: Table, column: Column, type: string, initial: string }>()
  const error = (message: string, table?: Table) => issues.push({ severity: 'Error', message, table })
  const warn = (message: string, table: Table) => issues.push({ severity: 'Warning', message, table })
  function checkName(name: string, names: Set<string>, table: Table) {
    const key = name.trim().toLowerCase()
    if (!key || /[\0\r\n]/.test(name) || new Blob([name]).size > 63) error('Use a nonempty identifier up to 63 bytes on one line.', table)
    if (names.has(key)) error('Duplicate name “' + name + '”.', table)
    names.add(key)
  }
  const names = new Set<string>()
  if (!model.tables.length) error('Add a table before generating SQL.')
  for (const table of model.tables) {
    checkName(table.name, names, table)
    if (!table.columns.length) error('Add at least one column.', table)
    else if (!table.columns.some(c => c.primary)) warn('No primary key defined.', table)
    const local = new Set<string>()
    for (const column of table.columns) {
      checkName(column.name, local, table)
      const type = postgresType(column.dataType)
      if (!type) error(column.name + ' has an unsupported PostgreSQL type.', table)
      const initial = type && defaultSQL(column, type)
      if (type && initial === undefined) error(column.name + ' has an invalid default for ' + type + '.', table)
      if (column.primary && column.nullable) error(column.name + ' is a nullable primary key.', table)
      fields.set(column.id, { table, column, type: type ?? '', initial: initial ?? '' })
    }
  }
  const targets = new Set<string>()
  const pairs = new Set<string>()
  const key = ({ table, column }: { table: Table, column: Column }) =>
    column.unique || (column.primary && table.columns.filter(c => c.primary).length === 1)
  for (const link of model.relationships) {
    const a = fields.get(link.source)
    const b = fields.get(link.target)
    const many = link.cardinality === 'M:N'
    if (!a || !b || a === b) {
      error(many ? 'Unresolved many-to-many relationship.' : 'Missing or invalid foreign key endpoint.', a?.table ?? b?.table)
      continue
    }
    const pair = [link.source, link.target].sort((x,y) => x < y ? -1 : 1).join(':')
    if (pairs.has(pair)) error('Duplicate relationship to ' + b.column.name + '.', b.table)
    pairs.add(pair)
    if (!key(a)) error(a.column.name + ' must be a standalone primary or unique key.', a.table)
    if (many) {
      if (!key(b)) error(b.column.name + ' must be a key for a many-to-many link.', b.table)
      else warn('SQL will create a junction table with ' + b.table.name + '.', a.table)
    } else {
      targets.add(link.target)
      if (a.type !== b.type) error(b.column.name + ' must match ' + a.table.name + '.' + a.column.name + ' (' + a.type + ').', b.table)
      if (link.cardinality === '1:N' && key(b)) warn(b.column.name + ' is unique, limiting this link to one-to-one.', b.table)
    }
  }
  for (const [id, { table, column }] of fields) {
    if (!column.primary && /_id$/i.test(column.name) && !targets.has(id)) warn(column.name + ' may need a foreign key.', table)
  }
  return { issues, fields }
}
