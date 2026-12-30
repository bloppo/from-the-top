import type { ClassSpec, GeneratedFile, Model } from './types'

// Keep user-supplied names out of syntax and path separators. Reserve built-ins
// used by the generated classes and device names on Windows.
export function identifier(raw: string, used: Set<string>, field = false) {
  const parts = raw.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[A-Za-z0-9]+/g) ?? []
  let name = parts.map(part => part[0].toUpperCase() + part.slice(1)).join('') || (field ? 'Field' : 'Model')
  if (/^\d/.test(name) || /^(con|prn|aux|nul|com\d|lpt\d|date|object|number|constructor|prototype)$/i.test(name)) {
    name = (field ? 'Field' : 'Model') + name
  }
  if (field) name = name[0].toLowerCase() + name.slice(1)
  let result = name
  for (let i = 2; used.has(result.toLowerCase()); i++) result = name + i
  used.add(result.toLowerCase())
  return result
}

function typeName(field: Model, classes: Map<string, ClassSpec>) {
  switch (field.dataType) {
    case 'Boolean': return 'boolean'
    case 'Integer':
    case 'Decimal': return 'number'
    case 'Date':
    case 'DateTime': return 'Date'
    case 'Custom': return classes.get(field.typeId!)!.name
    case 'Enum': return field.enumValues!.map(v => JSON.stringify(v)).join(' | ')
    case 'String':
    case 'UUID': return 'string'
    default: throw new Error('Invalid field type')
  }
}

function defaultExpression(field: Model) {
  const value = JSON.stringify(field.defaultValue)
  switch (field.dataType) {
    case 'Date':
    case 'DateTime': return 'new Date(' + value + ')'
    case 'Integer':
    case 'Decimal': return 'Number(' + value + ')'
    case 'Boolean': return field.defaultValue === 'true' ? 'true' : 'false'
    default: return value
  }
}

export function namedFields(fields: Model[]) {
  const used = new Set<string>()
  return fields.map(field => ({ field, name: identifier(field.name, used, true) }))
}

export function classBody(spec: ClassSpec, classes: Map<string, ClassSpec>, imports: Set<string>) {
  const immutable = spec.model.kind !== 'entity'
  const properties: string[] = []
  if (spec.model.kind === 'event') properties.push('  readonly $event = ' + JSON.stringify(spec.name))
  const inputs: string[] = []
  const assignments: string[] = []
  for (const { field, name } of namedFields(spec.fields)) {
    if (field.dataType === 'Custom' && field.typeId !== spec.model.id) {
      const target = classes.get(field.typeId!)!
      const prefix = spec.folder === target.folder ? './' : '../' + target.folder + '/'
      imports.add("import type { " + target.name + " } from '" + prefix + target.name + ".js'")
    }
    const type = typeName(field, classes)
    const optional = !field.required && !field.identifier
    const missing = optional && !field.defaultValue
    const readOnly = immutable || field.identifier
    const value = 'input.' + name + (field.defaultValue ? ' ?? ' + defaultExpression(field) : '')
    inputs.push('    ' + name + (optional || field.defaultValue ? '?' : '') + ': ' + type)
    if (readOnly && type === 'Date') {
      properties.push('  readonly #' + name + ': number' + (missing ? ' | undefined' : ''),
        '  get ' + name + '() { return ' + (missing ? 'this.#' + name + ' === undefined ? undefined : ' : '') +
          'new Date(this.#' + name + ') }')
      assignments.push('    this.#' + name + ' = (' + value + ')' + (missing ? '?' : '') + '.getTime()')
    } else {
      properties.push('  ' + (readOnly ? 'readonly ' : '') + name + (missing ? '?' : '') + ': ' + type)
      assignments.push('    this.' + name + ' = ' + value)
    }
  }
  if (immutable) assignments.push('    Object.freeze(this)')
  const lines = ['export class ' + spec.name + ' {', ...properties]
  if (inputs.length) lines.push('', '  constructor(input: {', ...inputs, '  }) {')
  else lines.push('  constructor() {')
  lines.push(...assignments, '  }', '}', '')
  return lines.join('\n')
}

export function domainFile(spec: ClassSpec, imports: Set<string>, bodies: string[]): GeneratedFile {
  const preamble = imports.size ? [...imports].sort().join('\n') + '\n\n' : ''
  return { path: 'domain/' + spec.folder + '/' + spec.name + '.ts', content: preamble + bodies.join('\n') }
}

export function generateClass(spec: ClassSpec, classes: Map<string, ClassSpec>): GeneratedFile {
  const imports = new Set<string>()
  return domainFile(spec, imports, [classBody(spec, classes, imports)])
}
