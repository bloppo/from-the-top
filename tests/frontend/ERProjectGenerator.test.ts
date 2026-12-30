import { checkImports, generateProject } from '../../src/er-designer/projectGenerator'
import { parseSQL } from '../../src/er-designer/sqlParser'

const { model } = parseSQL('CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);')

it('connects the generated modules, permissions and OpenAPI authentication', () => {
  const { files, errors } = generateProject(model)
  expect(errors).toEqual([])
  expect(files['frontend/pages/CustomersPage.tsx']).toContain('../components/CustomersForm.js')
  expect(files['backend/server.ts']).toContain('registerCustomersApi<RequestHandler>')
  expect(files['backend/server.ts']).toContain('customers:read')
  expect(files['database/schema.sql']).toContain('CREATE TABLE')
  expect(JSON.parse(files['documentation/Customers.openapi.json']).components.securitySchemes.session.scheme).toBe('basic')
  delete files['shared/types/Customers.types.ts']
  expect(checkImports(files).join()).toContain('Customers.types.js')
  files['package.json'] = '{"dependencies":{},"devDependencies":{}}'
  expect(checkImports(files).join()).toContain('needs express')
})

it('blocks unsupported types, empty models and incompatible references', () => {
  const invalid = parseSQL('CREATE TABLE a (id INTEGER PRIMARY KEY); CREATE TABLE b (id INTEGER REFERENCES a(id));').model
  invalid.tables[1].columns[0].dataType = 'TEXT'
  expect(generateProject(invalid).errors.join()).toMatch(/must match/)
  invalid.tables[0].columns[0].dataType = 'mystery'
  expect(generateProject(invalid).errors.join()).toMatch(/unsupported/)
  expect(generateProject({ ...model, tables: [] }).files).toEqual({})
})
