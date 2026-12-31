import type { EntityMapping, FieldMapping } from './applicationMapping'

function write(field: FieldMapping) {
  let value = 'entity.' + field.path.join('?.')
  if (field.type === 'Decimal') value += '?.toString()'
  if (field.type === 'DateTime') value += '?.toISOString()'
  if (field.type === 'Date') value += '?.toISOString().slice(0, 10)'
  return value + (field.nullable ? ' ?? null' : '')
}

function read(field: FieldMapping) {
  const raw = 'row[' + JSON.stringify(field.column) + ']'
  let value = field.nullable ? 'required(' + raw + ')' : raw
  if (field.type === 'Decimal') value = 'Number(' + value + ')'
  if (field.type === 'DateTime' || field.type === 'Date') value = 'new Date(' + value + ')'
  if (field.values) value = 'choice(' + value + ', ' + JSON.stringify(field.values) + ' as const)'
  if (field.reference) value = 'resolve.' + field.reference.name + '(' + value + ')'
  return field.nullable && !field.required ? raw + ' == null ? undefined : ' + value : value
}

export function mappingSource(mapping: EntityMapping) {
  const { entity, folder, row, fields, embedded } = mapping
  const imports = new Set([
    `import { ${entity} as Entity } from '../../domain/${folder}/${entity}.js'`,
    `import type { ${row}Row as Row } from '../../shared/types/${row}.types.js'`,
    `import type { ${row}Repository as Repository } from '../../backend/repositories/${row}.repository.js'`,
  ])
  const resolvers = new Set<string>()
  for (const { reference } of fields) {
    if (!reference) continue
    const { name, folder, key } = reference
    imports.add(`import type { ${name} as Ref${name} } from '../../domain/${folder}/${name}.js'`)
    resolvers.add(`  ${name}: (key: Ref${name}['${key}']) => Ref${name}`)
  }
  const members = fields.map(field => ({ path: field.reference ? field.path.slice(0, -1) : field.path, value: read(field) }))
  for (const item of [...embedded].reverse()) {
    const { path, name } = item
    imports.add(`import { ${name} as Value${name} } from '../../domain/value-objects/${name}.js'`)
    const inside = (parts: string[]) => path.every((key, i) => key === parts[i])
    const props = members.filter(m => inside(m.path) && m.path.length === path.length + 1)
      .map(m => m.path[path.length] + ': ' + m.value)
    const empty = fields.filter(f => inside(f.path)).map(f => 'row[' + JSON.stringify(f.column) + '] == null').join(' && ')
    members.push({ path, value: (item.optional ? empty + ' ? undefined : ' : '') +
      'new Value' + name + '({ ' + props.join(', ') + ' })' })
  }
  const body = members.filter(m => m.path.length === 1).map(m => '    ' + m.path[0] + ': ' + m.value)
  const resolverType = ['export type Resolvers = {', [...resolvers].join('\n'), '}'].join('\n')
  return `${[...imports].join('\n')}

${resolverType}

function required<T>(value: T | null): T {
  if (value == null) throw new Error('Incomplete embedded value')
  return value
}

function choice<T extends string>(value: string, allowed: readonly T[]): T {
  const match = allowed.find(v => v === value)
  if (match === undefined) throw new Error('Unknown enum value')
  return match
}

export function fromRow(row: Row, resolve: Resolvers): Entity {
  return new Entity({
${body.join(',\n')}
  })
}

export function toRow(entity: Entity): Row {
  return {
${fields.map(f => '    [' + JSON.stringify(f.column) + ']: ' + write(f)).join(',\n')}
  }
}

export function insertEntity(repository: Pick<Repository, 'create'>, entity: Entity) {
  return repository.create(toRow(entity))
}

export function validChoices(input: Record<string, unknown>) {
  const rules: [string, string[]][] = ${JSON.stringify(fields.filter(f => f.values).map(f => [f.column, f.values]))}
  return rules.every(([name, allowed]) => {
    const value = input[name]
    return !Object.hasOwn(input, name) || value == null || (typeof value === 'string' && allowed.includes(value))
  })
}
`
}
