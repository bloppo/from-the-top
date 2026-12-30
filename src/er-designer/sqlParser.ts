import { parse, type CreateColumnDef, type Expr, type TableConstraint } from 'pgsql-ast-parser'
import type { ImportResult, Model, SourceTable } from './types'
import { validate } from './validation'

function literal(expr: Expr) {
  switch (expr.type) {
    case 'integer': case 'numeric': case 'boolean': case 'string': return String(expr.value)
    case 'keyword': return expr.keyword
    case 'call':
      if (!expr.args.length && ['now','gen_random_uuid'].includes(expr.function.name)) return expr.function.name + '()'
  }
}

export function parseSQL(sql: string): ImportResult {
  if (!sql.trim() || sql.length > 250000) throw new Error('Enter up to 250,000 characters of PostgreSQL DDL.')
  const tables: SourceTable[] = []
  const warnings: string[] = []
  const errors: string[] = []
  function constraint(table: SourceTable, key: TableConstraint) {
    if (key.type === 'foreign key') {
      table.constraints.push({ kind: 'f', name: key.constraintName?.name, columns: key.localColumns.map(c => c.name), target: key.foreignTable.name,
        schema: key.foreignTable.schema, field: key.foreignColumns?.[0]?.name })
      if (key.onDelete || key.onUpdate) warnings.push(table.name + ' · Referential actions omitted.')
    } else if (key.type === 'check') warnings.push(table.name + ' · CHECK constraint omitted.')
    else table.constraints.push({ kind: key.type === 'unique' ? 'u' : 'p', name: key.constraintName?.name, columns: key.columns.map(c => c.name) })
  }
  function addColumn(table: SourceTable, def: CreateColumnDef) {
    const name = def.name.name
    const type = def.dataType
    if (type.kind === 'array') {
      errors.push(table.name + '.' + name + ' · Array types are unsupported.')
      return
    }
    const dataType = type.name + (type.config?.length ? '(' + type.config.join(',') + ')' : '')
    const column: SourceTable['columns'][number] = { name, dataType, nullable: true }
    table.columns.push(column)
    for (const key of def.constraints ?? []) {
      switch (key.type) {
        case 'primary key': case 'unique': table.constraints.push({ kind: key.type === 'unique' ? 'u' : 'p', name: key.constraintName?.name, columns: [name] }); break
        case 'not null': column.nullable = false; break
        case 'null': break
        case 'default': column.defaultValue = literal(key.default); column.hasDefault = true; break
        case 'reference': constraint(table, { ...key, type: 'foreign key', localColumns: [def.name] }); break
        default: warnings.push(table.name + '.' + name + ' · Omitted ' + key.type + '.')
      }
    }
  }
  let statements
  try { statements = parse(sql) } catch {
    throw new Error('Cannot parse this script. Check the PostgreSQL syntax and remove unsupported statements or data dumps.')
  }
  for (const statement of statements) {
    if (statement.type === 'create table') {
      const table: SourceTable = { ...statement.name, columns: [], constraints: [] }
      tables.push(table)
      if (statement.inherits) errors.push(table.name + ' · Inheritance is unsupported.')
      for (const def of statement.columns) {
        if (def.kind === 'column') addColumn(table, def)
        else errors.push(table.name + ' · LIKE is unsupported.')
      }
      for (const key of statement.constraints ?? []) constraint(table, key)
    } else if (statement.type === 'alter table') {
      const table = tables.find(t => t.name === statement.table.name && (!statement.table.schema || t.schema === statement.table.schema))
      if (!table) {
        errors.push('Missing CREATE TABLE for ' + statement.table.name + '.')
        continue
      }
      for (const change of statement.changes) {
        if (change.type === 'add constraint') constraint(table, change.constraint)
        else if (change.type === 'add column') addColumn(table, change.column)
        else if (change.type === 'alter column') {
          const column = table.columns.find(c => c.name === change.column.name)
          const op = change.alter
          if (!column) errors.push('Missing column ' + change.column.name + '.')
          else if (op.type === 'set not null' || op.type === 'drop not null') column.nullable = op.type === 'drop not null'
          else if (op.type === 'set default') {
            column.defaultValue = literal(op.default)
            column.hasDefault = true
          } else warnings.push(table.name + ' · Omitted ' + op.type + '.')
        } else warnings.push(table.name + ' · Omitted ' + change.type + '.')
      }
    } else warnings.push('Skipped ' + statement.type.toUpperCase() + ' statement.')
  }
  if (tables.some(t => t.schema)) warnings.push('Schema qualifiers are removed from table names.')
  return fromMetadata(tables, warnings, errors)
}

export function fromMetadata(source: SourceTable[], warnings: string[] = [], errors: string[] = []): ImportResult {
  const model: Model = { id: '', name: '', revision: 0, tables: [], relationships: [] }
  let id = 0
  for (const table of source) {
    const columns = table.columns.map(c => {
      let dataType = c.dataType.toUpperCase().replace(/^CHARACTER VARYING/, 'VARCHAR')
        .replace('TIMESTAMP WITHOUT TIME ZONE', 'TIMESTAMP').replace('TIMESTAMP WITH TIME ZONE', 'TIMESTAMPTZ')
        .replace(/^INT$/, 'INTEGER').replace(/^DECIMAL\b/, 'NUMERIC')
      if (['SERIAL','BIGSERIAL','SMALLSERIAL'].includes(dataType)) {
        dataType = dataType === 'SERIAL' ? 'INTEGER' : dataType.replace('SERIAL', 'INT')
        warnings.push(table.name + '.' + c.name + ' · Sequence omitted.')
      }
      if (!/^[A-Z][A-Z0-9_ (),]{0,39}$/.test(dataType)) errors.push('Unsupported type ' + dataType + '.')
      if (c.hasDefault && !c.defaultValue) warnings.push(table.name + '.' + c.name + ' · Default or generated expression omitted.')
      if ((c.defaultValue?.length ?? 0) > 200) errors.push(c.name + ' · Default exceeds 200 characters.')
      return { id: 'c' + ++id, name: c.name, dataType, nullable: c.nullable, primary: false, unique: false, defaultValue: c.defaultValue ?? '' }
    })
    model.tables.push({ id: 't' + ++id, name: table.name, x: 0, y: 0, columns })
    if (table.constraints.filter(key => key.kind === 'p').length > 1) errors.push(table.name + ' · Multiple primary key declarations.')
    for (const key of table.constraints) {
      if (key.kind === 'f') continue
      if (key.kind === 'c' || (key.kind === 'u' && key.columns.length > 1)) {
        warnings.push(table.name + ' · CHECK or multi-column uniqueness omitted.')
        continue
      }
      for (const name of key.columns) {
        const column = columns.find(c => c.name === name)
        if (!column) errors.push('Unknown key column ' + name + '.')
        else if (key.kind === 'p') { column.primary = true; column.nullable = false }
        else column.unique = true
      }
    }
  }
  source.forEach((table, i) => {
    const local = model.tables[i]
    for (const key of table.constraints.filter(k => k.kind === 'f')) {
      const remote = model.tables.find((t, j) => t.name === key.target && (!key.schema || source[j].schema === key.schema))
      if (!remote || key.columns.length !== 1) {
        warnings.push(table.name + ' · Omitted external or composite reference to ' + key.target + '.')
        continue
      }
      const a = remote.columns.find(c => key.field ? c.name === key.field : c.primary)
      const b = local.columns.find(c => c.name === key.columns[0])
      if (!a || !b) { errors.push(table.name + ' · Unknown foreign key column.'); continue }
      if (a.dataType !== b.dataType) {
        errors.push(table.name + '.' + b.name + ' must match ' + remote.name + '.' + a.name + '.')
        continue
      }
      const one = b.unique || (b.primary && local.columns.filter(c => c.primary).length === 1)
      model.relationships.push({ id: 'r' + ++id, source: a.id, target: b.id, cardinality: one ? '1:1' : '1:N' })
    }
  })
  for (const issue of validate(model).issues) {
    const text = (issue.table ? issue.table.name + ' · ' : '') + issue.message
    if (issue.message.includes('unsupported PostgreSQL type')) warnings.push(text + ' Edit this type before exporting SQL.')
    else if (issue.severity === 'Warning') warnings.push(text)
    else errors.push(text)
  }
  if (new Blob([JSON.stringify(model)]).size > 89000) errors.push('Model is too large. Import fewer tables.')
  return { model, warnings, errors, source }
}
