/** @jest-environment node */
import { unzipSync } from 'fflate'
import type { Model } from '../../src/domain-designer/types'
import { generateApplication } from '../../src/er-designer/applicationGenerator'
import { importDomain } from '../../src/er-designer/domainImport'
import { projectArchive } from '../../src/er-designer/projectExport'

function make(kind: Model['kind'], id: string, parentId: string, extra: Partial<Model> = {}): Model {
  return { id, name: id, kind, parentId, description: id, createdAt: '', updatedAt: '', ...extra }
}
const project = make('project', 'Store', '')
const records = [
  project, make('domain', 'Sales', 'Store'), make('context', 'Ordering', 'Sales'),
  make('aggregate', 'Basket', 'Ordering'), make('entity', 'Order', 'Basket', { rootFor: 'Basket' }),
  make('attribute', 'id', 'Order', { identifier: true, dataType: 'UUID' }),
  make('attribute', 'balance', 'Order', { required: true, dataType: 'Decimal' }),
  make('attribute', 'address', 'Order', { dataType: 'Custom', typeId: 'Address' }),
  make('valueObject', 'Address', 'Ordering'),
  make('attribute', 'city', 'Address', { required: true, dataType: 'String' }),
  make('attribute', 'state', 'Order', { dataType: 'Enum', enumValues: ['open', 'paid'] }),
  make('attribute', 'parent', 'Order', { dataType: 'Custom', typeId: 'Order' }),
  make('command', 'Pay', 'Basket', { links: ['Collect'] }),
  make('behavior', 'Collect', 'Basket', { links: ['Order', 'Paid'] }),
  make('event', 'Paid', 'Basket'),
]
const options = { name: 'My Store', contextId: '', behaviors: true, tests: true }

it('combines a saved schema and domain into a single PostgreSQL app with typed mappings', () => {
  const saved = importDomain(records, project.id).model
  saved.id = 'saved'
  saved.revision = 3
  const before = JSON.stringify([records, saved])
  const generated = generateApplication(records, project, saved, options)
  expect(generated.errors).toEqual([])
  const { files } = generated
  expect(files['domain/aggregates/Order.ts']).toContain('class Order')
  expect(files['application/command-handlers/PayHandler.ts']).toContain('TODO')
  expect(files['domain/events/Paid.ts']).toContain('class Paid')
  expect(files['backend/server.ts']).toContain('validChoices')
  expect(files['application/mappings/Order.ts']).toContain('entity.address?.city')
  expect(files['application/mappings/Order.ts']).toContain('entity.parent?.id')
  expect(files['application/mappings/Order.ts']).toContain('entity.balance?.toString()')
  expect(files['tests/mappings.test.ts']).toContain('insertEntity')
  expect(files['package.json']).not.toContain('neo4j')
  expect(JSON.parse(files['documentation/mappings.json']).schema.revision).toBe(3)
  const zip = unzipSync(projectArchive(generated, 'generated-application'))
  expect(zip['generated-application/database/schema.sql']).toBeDefined()
  expect(Object.keys(zip).some(path => path.endsWith('/.env') || path.includes('node_modules'))).toBe(false)
  expect(JSON.stringify([records, saved])).toBe(before)
})

it('blocks missing foreign keys and incompatible column definitions before export', () => {
  const saved = importDomain(records, project.id).model
  saved.relationships = []
  saved.tables[0].columns.find(c => c.name === 'balance')!.dataType = 'TEXT'
  const result = generateApplication(records, project, saved, options)
  expect(result.errors.join()).toMatch(/Relationship/)
  expect(result.errors.join()).toMatch(/balance/)
  expect(result.files).toEqual({})
  expect(() => projectArchive(result)).toThrow()
})

it('scopes the export and honors optional tests and operations', () => {
  const other = [make('context', 'Unrelated', 'Sales'), make('valueObject', 'Secret', 'Unrelated')]
  const result = generateApplication([...records, ...other], project, undefined,
    { ...options, contextId: 'Ordering', behaviors: false, tests: false })
  expect(result.errors).toEqual([])
  expect(result.files['documentation/domain.json']).not.toContain('Secret')
  expect(Object.keys(result.files).join()).not.toMatch(/PayHandler|tests\/|domain\/events/)
  expect(JSON.parse(result.files['package.json']).scripts.test).toBeUndefined()
  expect(result.files['frontend/App.tsx']).toContain('My Store')
})

it('rejects invalid domains and missing contexts', () => {
  expect(generateApplication(records.slice(0, 3), project, undefined, options).errors.join()).toMatch(/No entities/)
  expect(generateApplication(records, project, undefined, { ...options, contextId: 'missing' }).errors.join()).toMatch(/context/)
})
