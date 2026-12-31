// Execution has its own closed set of operations. Downloaded SQL never enters this module.
function requirePlan(condition, message, status = 409) {
  if (!condition) throw Object.assign(new Error(message), { planStatus: status })
}

function quote(name) {
  requirePlan(typeof name === 'string' && name.trim() && !/[\0\r\n]/.test(name) &&
    Buffer.byteLength(name) <= 63, 'Invalid PostgreSQL identifier.', 400)
  return '"' + name.replaceAll('"', '""') + '"'
}

function typeOf(raw) {
  const type = raw.trim().toUpperCase().replace(/\s*([(),])\s*/g, '$1')
    .replace(/^INT$/, 'INTEGER').replace(/^DECIMAL\b/, 'NUMERIC')
    .replace(/^CHARACTER VARYING\b/, 'VARCHAR').replace(/^TIMESTAMP WITHOUT TIME ZONE$/, 'TIMESTAMP')
    .replace(/^TIMESTAMP WITH TIME ZONE$/, 'TIMESTAMPTZ')
  if (['TEXT','INTEGER','BIGINT','SMALLINT','UUID','BOOLEAN','DATE','TIMESTAMP','TIMESTAMPTZ','NUMERIC','VARCHAR'].includes(type)) return type
  const size = /^VARCHAR\(([1-9]\d{0,7})\)$/.exec(type)
  if (size && +size[1] <= 10485760) return type
  const number = /^NUMERIC\(([1-9]\d{0,3})(?:,(\d{1,4}))?\)$/.exec(type)
  requirePlan(number && +number[1] <= 1000 && +(number[2] || 0) <= +number[1], 'Unsupported PostgreSQL column type.')
  return type
}

function initial(column) {
  const value = column.defaultValue.trim()
  if (!value) return ''
  const type = typeOf(column.dataType)
  if (type === 'UUID' && /^gen_random_uuid\(\)$/i.test(value)) return ' DEFAULT pg_catalog.gen_random_uuid()'
  if (type === 'DATE' && /^current_date$/i.test(value)) return ' DEFAULT CURRENT_DATE'
  if (type.startsWith('TIMESTAMP') && /^(current_timestamp|now\(\))$/i.test(value)) return ' DEFAULT CURRENT_TIMESTAMP'
  // PostgreSQL casts the quoted literal to the declared built-in type inside the transaction.
  requirePlan(!value.includes('\0'), 'Invalid column default.')
  return " DEFAULT E'" + value.replaceAll('\\', '\\\\').replaceAll("'", "''") + "'"
}

function buildPlan(model, schema, snapshot) {
  requirePlan(snapshot && !snapshot.readOnly && !snapshot.incomplete && snapshot.tables.length <= 200,
    'The schema is unavailable, read-only or cannot be inspected completely.')
  requirePlan(!snapshot.conflicts.length, 'Another database object uses a requested table name.')
  const live = new Map(snapshot.tables.map(t => [t.name, t]))
  const columns = new Map()
  const qualified = name => quote(schema) + '.' + quote(name)
  const statements = [], locks = [], references = []
  const unique = new Set(model.relationships.filter(r => r.cardinality === '1:1').map(r => r.target))
  const tables = new Map()
  for (const table of model.tables) {
    requirePlan(!/^(app_sessions|audit_events|audit_events_id_seq|deployment_history)$/i.test(table.name),
      'Application infrastructure is protected.')
    requirePlan(table.columns.length && !tables.has(table.name), 'Invalid or empty table.')
    tables.set(table.name, table)
    const keys = table.columns.filter(c => c.primary)
    for (const c of table.columns) {
      quote(c.name)
      requirePlan(!columns.has(c.id) && !(c.primary && c.nullable), 'Invalid column or primary key.')
      columns.set(c.id, { table, column: c, single: c.primary && keys.length === 1 })
    }
    const target = qualified(table.name)
    const existing = live.get(table.name)
    if (!existing) {
      requirePlan(snapshot.canCreate, 'CREATE privilege required on the selected schema.')
      const definitions = table.columns.map(c =>
        quote(c.name) + ' ' + typeOf(c.dataType) + (c.nullable ? '' : ' NOT NULL') +
        ((c.unique || unique.has(c.id)) && !columns.get(c.id).single ? ' UNIQUE' : '') + initial(c))
      if (keys.length) definitions.push('PRIMARY KEY (' + keys.map(c => quote(c.name)).join(', ') + ')')
      statements.push('CREATE TABLE ' + target + ' (\n  ' + definitions.join(',\n  ') + '\n)')
      continue
    }

    requirePlan(!existing.inherited && existing.owned, 'Existing targets must be owned, ordinary non-inherited tables.')
    locks.push(target)
    const primary = existing.constraints.find(k => k.kind === 'p')?.columns ?? []
    requirePlan(JSON.stringify(primary) === JSON.stringify(keys.map(c => c.name)), 'Changing a primary key is blocked.')
    for (const old of existing.columns) {
      const c = table.columns.find(f => f.name === old.name)
      requirePlan(c, 'Removing or renaming a column is blocked.')
      const distinct = existing.constraints.some(k => k.kind === 'u' && k.columns.length === 1 && k.columns[0] === old.name)
      requirePlan(typeOf(old.dataType) === typeOf(c.dataType) && old.nullable === c.nullable &&
        !old.hasDefault && !c.defaultValue && (columns.get(c.id).single || distinct === (c.unique || unique.has(c.id))),
      'Existing columns must match exactly. Changes and unverifiable defaults are blocked.')
    }
    for (const c of table.columns.filter(c => !existing.columns.some(old => old.name === c.name))) {
      requirePlan(c.nullable && !c.unique && !c.primary && !unique.has(c.id) && !c.defaultValue,
        'Only nullable columns without defaults or constraints can be added.')
      statements.push('ALTER TABLE ONLY ' + target + ' ADD COLUMN ' + quote(c.name) + ' ' + typeOf(c.dataType))
    }
    for (const key of existing.constraints.filter(k => k.kind === 'f')) {
      requirePlan(key.schema === schema && key.columns.length === 1, 'External and composite foreign keys require manual review.')
      references.push(JSON.stringify([table.name, key.columns[0], key.target, key.field]))
    }
  }

  for (const link of model.relationships) {
    const a = columns.get(link.source), b = columns.get(link.target)
    requirePlan(a && b && ['1:1','1:N'].includes(link.cardinality) && (a.single || a.column.unique) &&
      typeOf(a.column.dataType) === typeOf(b.column.dataType), 'Unsupported relationship or invalid referenced key.')
    if (live.has(a.table.name) || live.has(b.table.name)) {
      const index = references.indexOf(JSON.stringify([b.table.name, b.column.name, a.table.name, a.column.name]))
      requirePlan(index >= 0, 'New foreign keys are limited to new tables.')
      references.splice(index, 1)
    } else {
      statements.push('ALTER TABLE ' + qualified(b.table.name) + ' ADD FOREIGN KEY (' + quote(b.column.name) +
        ') REFERENCES ' + qualified(a.table.name) + ' (' + quote(a.column.name) + ')')
    }
  }
  requirePlan(!references.length, 'Removing an existing foreign key is blocked.')
  requirePlan(statements.length, 'No eligible changes to deploy.')
  return { statements, locks: locks.sort() }
}

module.exports = { buildPlan, quote, requirePlan }
