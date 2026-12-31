import type { EntityMapping, FieldMapping } from './applicationMapping'

function sample(field: FieldMapping) {
  switch (field.type) {
    case 'Date': return '2026-01-01'
    case 'DateTime': return '2026-01-01T00:00:00.000Z'
    case 'Boolean': return false
    case 'Integer': return 1
    case 'Decimal': return '3.25'
    case 'UUID': return '00000000-0000-4000-8000-000000000001'
    case 'Enum': return field.values![0]
    default: return 'sample'
  }
}

export function mappingTests(mappings: EntityMapping[]) {
  const imports = mappings.map(({ row }, i) =>
    `import * as M${i} from '../application/mappings/${row}.js'`)
  const tests = mappings.map(({ fields, row }, i) => {
    const values = Object.fromEntries(fields.map(f => [f.column, sample(f)]))
    const references = new Set(fields.flatMap(({ reference }) => reference ? [
      `    ${reference.name}: key => ({ ${reference.key}: key } as ReturnType<M${i}.Resolvers['${reference.name}']>)`,
    ] : []))
    const choice = fields.find(f => f.values)
    return `test('${row} maps a database row through its entity and repository', async () => {
  const row = ${JSON.stringify(values)}
  const entity = M${i}.fromRow(row, {
${[...references].join(',\n')}
  })
  deepStrictEqual(M${i}.toRow(entity), row)
  equal(M${i}.validChoices(row), true)
${choice ? '  equal(M' + i + '.validChoices({ [' + JSON.stringify(choice.column) + ']: 123 }), false)\n' : ''}  const result = await M${i}.insertEntity({ async create(input) {
    deepStrictEqual(input, row)
    return row
  } }, entity)
  deepStrictEqual(result, row)
})`
  })
  return `import { test } from 'node:test'
import { deepStrictEqual, equal } from 'node:assert/strict'
${imports.join('\n')}

${tests.join('\n\n')}
`
}
