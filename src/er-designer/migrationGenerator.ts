import { quote } from './sqlGenerator'
import type { Change, Comparison } from './schemaDiff'

type Operation = NonNullable<Change['operation']>
const order: Record<Operation['action'], number> = {
  dropForeign: 0, dropKey: 1, create: 2, add: 3, type: 4, default: 5,
  nullable: 6, primary: 7, unique: 8, foreign: 9, dropColumn: 10,
}

function definition(c: Extract<Operation, { action: 'add' }>['column']) {
  return quote(c.name) + ' ' + c.type + (c.nullable ? '' : ' NOT NULL') +
    (c.unique ? ' UNIQUE' : '') + (c.initial ? ' DEFAULT ' + c.initial : '')
}

const primary = (keys: string[]) => 'PRIMARY KEY (' + keys.map(quote).join(', ') + ')'

function render(table: string, op: Operation, schema?: string) {
  const qualify = (name: string) => (schema ? quote(schema) + '.' : '') + quote(name)
  const alter = 'ALTER TABLE ' + qualify(table) + ' '
  switch (op.action) {
    case 'create': {
      const rows = op.columns.map(definition)
      if (op.primary.length) rows.push(primary(op.primary))
      return 'CREATE TABLE ' + qualify(table) + ' (\n  ' + rows.join(',\n  ') + '\n)'
    }
    case 'add': return alter + 'ADD COLUMN ' + definition(op.column)
    case 'dropColumn': return alter + 'DROP COLUMN ' + quote(op.name)
    case 'type': return alter + 'ALTER COLUMN ' + quote(op.name) + ' TYPE ' + op.value
    case 'nullable': return alter + 'ALTER COLUMN ' + quote(op.name) + (op.value ? ' DROP' : ' SET') + ' NOT NULL'
    case 'default': return alter + 'ALTER COLUMN ' + quote(op.name) + (op.value ? ' SET DEFAULT ' + op.value : ' DROP DEFAULT')
    case 'unique': return alter + 'ADD UNIQUE (' + quote(op.name) + ')'
    case 'primary': return alter + 'ADD ' + primary(op.names)
    case 'dropKey': case 'dropForeign': return alter + 'DROP CONSTRAINT ' + quote(op.name)
    case 'foreign': return alter + 'ADD FOREIGN KEY (' + quote(op.name) + ') REFERENCES ' +
      qualify(op.parent) + ' (' + quote(op.field) + ')'
  }
}

export function generateMigration(diff: Comparison, selected: ReadonlySet<number> = new Set()) {
  if (diff.errors.length) return ''
  const omitted = diff.changes.filter((change, i) => !change.operation || (change.risk && !selected.has(i)))
  function missing(table: string, name: string) {
    return omitted.some(({ table: owner, operation }) => {
      if (owner !== table) return false
      if (operation?.action === 'add') return operation.column.name === name
      return operation?.action === 'type' && operation.name === name
    })
  }
  const steps = diff.changes.flatMap(({ operation, risk, table }, i) => {
    if (!operation || (risk && !selected.has(i))) return []
    if (operation.action === 'primary' && operation.names.some(name => missing(table, name))) return []
    if (operation.action === 'foreign') {
      const { parent, field, name } = operation
      if (missing(table, name) || missing(parent, field)) return []
      if (omitted.some(change => change.table === parent &&
        ((change.operation?.action === 'primary' && change.operation.names.includes(field)) ||
         (change.operation?.action === 'unique' && change.operation.name === field)))) return []
    }
    return [{ order: order[operation.action], sql: render(table, operation, diff.schema) + ';' }]
  })
  if (!steps.length) return ''
  const skipped = diff.changes.length - steps.length
  const header = skipped ? '-- Partial migration. Review ' + skipped + ' omitted change(s) before use.\n' : ''
  return header + 'BEGIN;\n\n' + steps.sort((a,b) => a.order - b.order).map(s => s.sql).join('\n\n') + '\n\nCOMMIT;\n'
}
