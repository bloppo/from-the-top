import type { GeneratedFile } from './codeGenerationTypes'
import type { Column, Model } from './types'

export function typeName(name: string, used: Set<string>) {
  const words = name.normalize('NFKD').replace(/\p{M}/gu, '').match(/[a-zA-Z0-9]+/g) ?? []
  const stem = words.map(word => word[0].toUpperCase() + word.slice(1)).join('') || 'Table'
  const base = /^(?:\d|(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$)/i.test(stem) ? 'Table' + stem : stem
  let result = base
  let suffix = 2
  while (used.has(result.toLowerCase())) result = base + suffix++
  used.add(result.toLowerCase())
  return result
}

function mappedType(raw: string) {
  const type = raw.trim().toUpperCase().replace(/\s+/g, ' ')
  if (/^(SMALLINT|INT|INTEGER|INT2|INT4|REAL|DOUBLE PRECISION|FLOAT4|FLOAT8|SMALLSERIAL|SERIAL)$/.test(type)) return 'number'
  if (/^(BOOLEAN|BOOL)$/.test(type)) return 'boolean'
  if (/^(JSON|JSONB)$/.test(type)) return 'JsonValue'
  // Serialized values retain precision and do not assume a client timezone.
  if (/^(UUID|TEXT|BIGINT|INT8|BIGSERIAL|DATE|TIME|TIMETZ|TIMESTAMP|TIMESTAMPTZ|TIMESTAMP (WITH|WITHOUT) TIME ZONE)$/.test(type)) return 'string'
  if (/^(CHAR|CHARACTER|VARCHAR|CHARACTER VARYING|NUMERIC|DECIMAL)(\s*\(\s*\d+\s*(,\s*\d+\s*)?\))?$/.test(type)) return 'string'
  return 'unknown'
}

function doc(text: string) {
  return '/** ' + text.replace(/\s+/g, ' ').replaceAll('*/', '* /').replaceAll('@', '&#64;') + ' */'
}

function key(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name)
}

function field(column: Column, type: string) {
  const tags = [column.dataType, column.primary && 'primary key', column.unique && 'unique',
    column.defaultValue.trim() && 'has default'].filter(Boolean)
  const description = [column.description, column.businessDefinition, tags.join(', ')].filter(Boolean).join(' · ')
  return { column, key: key(column.name), comment: doc(description), value: type + (column.nullable ? ' | null' : '') }
}

export function generateTypeScript(model: Model): GeneratedFile[] {
  const used = new Set<string>()
  return model.tables.map(table => {
    const name = typeName(table.name, used)
    const warnings: string[] = []
    let json = false
    const fields = table.columns.map(column => {
      const type = mappedType(column.dataType)
      if (type === 'unknown') warnings.push(column.name + ' uses ' + column.dataType + '. Review its unknown type before integration.')
      if (type === 'JsonValue') json = true
      return field(column, type)
    })
    if (!fields.length) warnings.push('No columns defined. Only empty objects are allowed.')
    if (!table.columns.some(c => c.primary)) warnings.push('No primary key defined. All columns are updatable.')
    const blocks = [doc(model.name + ' · version ' + model.revision + ' · ' + table.name)]
    if (json) blocks.push('type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }')
    const row = name + 'Row'
    const definitions = [
      { title: row, description: table.description || 'Saved row from ' + table.name, mode: 'row' },
      { title: 'Create' + name, description: 'Values for a new row. Nullable and defaulted fields may be omitted.', mode: 'create' },
      { title: 'Update' + name, description: 'Partial changes. Primary keys are excluded.', mode: 'update' },
    ]
    for (const { title, description, mode } of definitions) {
      const lines = fields.filter(f => mode !== 'update' || !f.column.primary).map(f => {
        const optional = mode === 'update' || (mode === 'create' && (f.column.nullable || !!f.column.defaultValue.trim() ||
          /^(SMALLSERIAL|SERIAL|BIGSERIAL)$/i.test(f.column.dataType)))
        const property = '  ' + f.key + (optional ? '?' : '') + ': '
        return mode === 'row' ? '  ' + f.comment + '\n' + property + f.value :
          property + row + '[' + JSON.stringify(f.column.name) + ']'
      })
      blocks.push(doc(description) + '\n' + (lines.length
        ? 'export interface ' + title + ' {\n' + lines.join('\n') + '\n}'
        : 'export type ' + title + ' = Record<string, never>'))
    }
    return { tableId: table.id, tableName: table.name, typeName: name, filename: name + '.types.ts', warnings, content: blocks.join('\n\n') + '\n' }
  })
}
