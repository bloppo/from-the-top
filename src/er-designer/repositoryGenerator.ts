import type { Column, Model, Table } from './types'
import type { GeneratedFile } from './codeGenerationTypes'
import { generateTypeScript, typeName } from './typescriptGenerator'
import { databaseTemplate, valuesTemplate, readTemplate, keyTemplate, updateTemplate } from './repositoryTemplates'
import { quote } from './sqlGenerator'

const literal = (value: unknown) => JSON.stringify(value)

function projection(column: Column) {
  const field = quote(column.name)
  // pg normally turns timestamps into Date objects. Match the generated string contract.
  return /^(DATE|TIME|TIMESTAMPTZ|TIMETZ|TIMESTAMP|BIGINT|BIGSERIAL|INT8|NUMERIC|DECIMAL)\b/i.test(column.dataType)
    ? field + '::text AS ' + field : field
}

function keyHelpers(keys: Column[]) {
  const names = keys.map(c => literal(c.name))
  const single = keys.length === 1
  const key = single ? 'Row[' + names[0] + ']' : 'Pick<Row, ' + names.join(' | ') + '>'
  const where = keys.map((c, i) => quote(c.name) + ' = $' + (i + 1)).join(' AND ')
  const values = names.map(n => single ? 'id' :
    'Object.prototype.hasOwnProperty.call(id, ' + n + ') ? id[' + n + '] : undefined')
  return `type Key = ${key}
const whereKey = ${literal(' WHERE ' + where)}

function keyValues(id: Key) {
  if (id == null) throw new Error('Missing primary key.')
  const values = [${values.join(', ')}]
  if (values.some(value => value == null)) throw new Error('Incomplete primary key.')
  return values.map((value, i) => bind(keyNames[i]!, value))
}`
}

export function foreignLookups(model: Model, table: Table) {
  const used = new Set(['id'])
  return table.columns.filter(c => model.relationships.some(l => l.cardinality !== 'M:N' && l.target === c.id))
    .map(column => ({ column, suffix: typeName(column.name, used) }))
}

function repository(model: Model, table: Table, types: GeneratedFile): GeneratedFile {
  const name = types.typeName
  const warnings = types.warnings.filter(w => !w.startsWith('No primary key'))
  const keys = table.columns.filter(c => c.primary)
  const editable = keys.length > 0 && table.columns.some(c => !c.primary)
  const filename = name + '.repository.ts'
  if (!table.columns.length) return { ...types, filename, content: '', warnings: ['Add columns to generate this repository.'] }
  const identifiers = [table.name, ...table.columns.map(c => c.name)]
  if (identifiers.some(id => !id.trim() || /[\0\r\n]/.test(id) || new Blob([id]).size > 63) ||
      new Set(table.columns.map(c => c.name)).size !== table.columns.length) {
    return { ...types, filename, content: '', warnings: ['Fix invalid or duplicate PostgreSQL identifiers before generating queries.'] }
  }
  if (!keys.length) warnings.push('No primary key. Key lookups, updates and deletes are omitted. Page ordering is not guaranteed.')
  else if (!editable) warnings.push('All columns belong to the primary key. Updates are omitted.')
  const ids = new Set(table.columns.map(c => c.id))
  if (model.relationships.some(l => l.cardinality === 'M:N' && (ids.has(l.source) || ids.has(l.target)))) {
    warnings.push('Model a junction table explicitly to generate many-to-many lookups.')
  }
  const imports = [name + 'Row as Row', 'Create' + name + ' as Create']
  if (editable) imports.push('Update' + name + ' as Update')
  const order = keys.length ? ' ORDER BY ' + keys.map(c => quote(c.name)).join(', ') : ''
  const columns = table.columns.map(c => [c.name, quote(c.name)])
  const json = table.columns.filter(c => /^JSONB?$/i.test(c.dataType)).map(c => c.name)
  const parts = [
    `import type { ${imports.join(', ')} } from './${name}.types.js'`,
    databaseTemplate,
    `const table = ${literal(quote(table.name))}
const columns = new Map<string, string>(${literal(columns)})
const keyNames: string[] = ${literal(keys.map(c => c.name))}
const keys = new Set(keyNames)
const jsonFields = new Set<string>(${literal(json)})
const projection = ${literal(table.columns.map(projection).join(', '))}
const select = 'SELECT ' + projection + ' FROM ' + table
const order = ${literal(order)}`,
    valuesTemplate,
  ]
  if (keys.length) parts.push(keyHelpers(keys))
  parts.push(`export class ${name}Repository {
  private readonly db: Queryable

  constructor(db: Queryable) {
    this.db = db
  }`, readTemplate)
  if (keys.length) parts.push(keyTemplate)
  if (editable) parts.push(updateTemplate)
  for (const { column, suffix } of foreignLookups(model, table)) {
    const field = literal(column.name)
    const where = literal(' WHERE ' + quote(column.name) + ' IS NOT DISTINCT FROM $1')
    parts.push(`  async findBy${suffix}(value: Row[${field}], limit = 50, offset = 0): Promise<Row[]> {
    const sql = select + ${where} + order + ' LIMIT $2 OFFSET $3'
    const result = await this.db.query(sql, [bind(${field}, value), ...page(limit, offset)])
    return result.rows as Row[]
  }`)
  }
  return { ...types, filename, warnings, content: parts.join('\n\n') + '\n}\n' }
}

export function generateRepositories(model: Model): GeneratedFile[] {
  const types = generateTypeScript(model)
  return model.tables.map((table, i) => repository(model, table, types[i]))
}
