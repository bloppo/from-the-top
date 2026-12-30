import type { Column } from './types'

export function fieldRule(column: Column) {
  const type = column.dataType.toUpperCase().trim()
  const sizes = type.match(/\d+/g)?.map(Number) ?? []
  let kind = 'unsupported'
  let pattern: string | undefined
  let maxLength: number | undefined
  let minimum: number | undefined
  let maximum: number | undefined
  if (/^(INTEGER|INT|INT4|SERIAL|SMALLINT|INT2|SMALLSERIAL)$/.test(type)) {
    kind = 'integer'
    minimum = /SMALL|INT2/.test(type) ? -32768 : -2147483648
    maximum = -minimum - 1
  } else if (/^(REAL|DOUBLE PRECISION|FLOAT4|FLOAT8)$/.test(type)) kind = 'number'
  else if (/^(BOOLEAN|BOOL)$/.test(type)) kind = 'boolean'
  else if (/^JSONB?$/.test(type)) kind = 'json'
  else if (/^(TEXT|VARCHAR|CHARACTER VARYING|CHARACTER|CHAR)\b/.test(type)) {
    kind = 'string'
    maxLength = sizes[0] ?? (/^(CHAR|CHARACTER)$/.test(type) ? 1 : undefined)
  } else if (type === 'UUID') {
    kind = 'uuid'
    pattern = '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$'
  } else if (/^(BIGINT|INT8|BIGSERIAL)$/.test(type)) {
    kind = 'bigint'
    pattern = '^-?[0-9]{1,19}$'
  } else if (/^(NUMERIC|DECIMAL)\b/.test(type)) {
    kind = 'decimal'
    pattern = '^-?[0-9]+([.][0-9]+)?$'
  } else if (type === 'DATE' || /^TIMESTAMP(TZ)?( (WITH|WITHOUT) TIME ZONE)?$/.test(type)) {
    kind = type === 'DATE' ? 'date' : 'timestamp'
    pattern = '^[0-9]{4}-[0-9]{2}-[0-9]{2}' + (kind === 'date' ? '' :
      '[T ]([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9]([.][0-9]{1,6})?)?(Z|[+-]([01][0-9]|2[0-3])(:?[0-5][0-9])?)?') + '$'
  } else if (/^(TIME|TIMETZ)$/.test(type)) {
    kind = 'time'
    pattern = '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9]([.][0-9]{1,6})?)?([+-][0-9]{2}(:?[0-5][0-9])?)?$'
  }
  return {
    name: column.name, kind, nullable: column.nullable, primary: column.primary,
    required: !column.nullable && !column.defaultValue.trim() && !/^(SMALLSERIAL|SERIAL|BIGSERIAL)$/.test(type),
    pattern, maxLength, minimum, maximum,
    precision: kind === 'decimal' ? sizes[0] : undefined,
    scale: kind === 'decimal' ? sizes[1] ?? 0 : undefined,
  }
}

export function formRule(column: Column) {
  const rule = fieldRule(column)
  return {
    ...rule,
    defaulted: !!column.defaultValue.trim() || /^(SMALLSERIAL|SERIAL|BIGSERIAL)$/i.test(column.dataType),
    zoned: /^(TIMESTAMPTZ|TIMESTAMP WITH TIME ZONE)$/i.test(column.dataType),
    hint: column.businessDefinition || column.description || '',
  }
}

export function validationTemplate(columns: Column[]) {
  return `type Rule = {
  name: string, kind: string, nullable: boolean, primary: boolean, required: boolean,
  pattern?: string, minimum?: number, maximum?: number, maxLength?: number, precision?: number, scale?: number
}
const rules: Rule[] = ${JSON.stringify(columns.map(fieldRule), null, 2)}

class InvalidInput extends Error {}

function invalid(message: string): never {
  throw new InvalidInput(message)
}

function parseValue(field: Rule, value: unknown, parameter = false): unknown {
  const fail = () => invalid('Invalid value for ' + field.name)
  if (value === null && field.nullable && !parameter) return null
  if (value == null || field.kind === 'unsupported') return fail()
  if (field.kind === 'json') {
    if (parameter) return fail()
    return value
  }
  if (field.kind === 'boolean') {
    if (parameter && (value === 'true' || value === 'false')) return value === 'true'
    return typeof value === 'boolean' ? value : fail()
  }
  if (field.kind === 'integer' || field.kind === 'number') {
    if (parameter && typeof value === 'string' && /^-?[0-9]+([.][0-9]+)?$/.test(value)) value = Number(value)
    if (typeof value !== 'number' || !Number.isFinite(value)) return fail()
    if (field.kind === 'integer' && (!Number.isInteger(value) || value < field.minimum! || value > field.maximum!)) return fail()
    return value
  }
  if (typeof value !== 'string' || value.includes('\\0')) return fail()
  if (field.maxLength && Array.from(value).length > field.maxLength) return fail()
  if (field.pattern && !new RegExp(field.pattern).test(value)) return fail()
  if (field.kind === 'bigint' && BigInt.asIntN(64, BigInt(value)) !== BigInt(value)) return fail()
  if (field.precision) {
    const [whole, fraction = ''] = value.replace(/^-?0*/, '').split('.')
    if (whole!.length > field.precision - field.scale! || fraction.length > field.scale!) return fail()
  }
  if (field.kind === 'date' || field.kind === 'timestamp') {
    const day = value.slice(0, 10)
    if (day.startsWith('0000') || !Number.isFinite(Date.parse(day)) || !new Date(day).toISOString().startsWith(day)) return fail()
  }
  return value
}

function body(input: unknown, update: boolean, allowed?: readonly string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid('Expected a JSON object.')
  const output: Record<string, unknown> = Object.create(null)
  for (const [name, value] of Object.entries(input)) {
    const rule = rules.find(r => r.name === name)
    if (!rule || (update && rule.primary) || (allowed && !allowed.includes(name))) return invalid('Field is not writable: ' + name)
    output[name] = parseValue(rule, value)
  }
  if (update && !Object.keys(output).length) return invalid('Empty update.')
  if (!update) for (const field of rules) {
    if (field.required && !(field.name in output)) return invalid('Required field: ' + field.name)
  }
  return output
}

function parameter(name: string, raw: unknown) {
  const field = rules.find(r => r.name === name)
  if (!field || typeof raw !== 'string') return invalid('Invalid parameter.')
  return parseValue(field, raw, true)
}

function pagination(query: Record<string, unknown>, extended = false) {
  const names = extended ? ['limit', 'offset', 'filter', 'value', 'sort', 'direction'] : ['limit', 'offset']
  for (const [name, value] of Object.entries(query)) {
    if (!names.includes(name) || typeof value !== 'string') return invalid('Invalid query parameter.')
  }
  function integer(raw: unknown, fallback: number) {
    if (raw === undefined) return fallback
    if (typeof raw !== 'string' || !/^[0-9]+$/.test(raw) || !Number.isSafeInteger(Number(raw))) return invalid('Invalid pagination.')
    return Number(raw)
  }
  const limit = integer(query.limit, 50)
  if (limit < 1 || limit > 1000) return invalid('Limit must be 1 to 1000.')
  return [limit, integer(query.offset, 0)] as const
}

function options(query: Record<string, unknown>) {
  const result: { sort?: string, direction?: 'asc' | 'desc', filter?: { column: string, value: unknown } } = {}
  if (query.sort !== undefined || query.direction !== undefined) {
    const { sort, direction = 'asc' } = query
    if (typeof sort !== 'string' || !rules.some(r => r.name === sort && !['json','unsupported'].includes(r.kind)) ||
        (direction !== 'asc' && direction !== 'desc')) return invalid('Invalid sort.')
    result.sort = sort
    result.direction = direction
  }
  if (query.filter !== undefined || query.value !== undefined) {
    if (typeof query.filter !== 'string') return invalid('Specify a filter field and value.')
    result.filter = { column: query.filter, value: parameter(query.filter, query.value) }
  }
  return result
}`
}
