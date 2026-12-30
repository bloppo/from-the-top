import { generateReact } from '../../src/er-designer/reactGenerator'
import { formRule } from '../../src/er-designer/validationGenerator'
import { parseSQL } from '../../src/er-designer/sqlParser'

it('maps controls, constraints and default modes from the API rules', () => {
  const { model } = parseSQL(`CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    label VARCHAR(25) NOT NULL,
    active BOOLEAN NOT NULL,
    start_at TIMESTAMPTZ,
    metadata JSONB,
    total DECIMAL(10,2)
  );`)
  const rules = model.tables[0].columns.map(formRule)
  expect(rules[0]).toMatchObject({ kind: 'uuid', primary: true, defaulted: true, required: false })
  expect(rules[1]).toMatchObject({ kind: 'string', maxLength: 25, required: true })
  expect(rules[2].kind).toBe('boolean')
  expect(rules[3]).toMatchObject({ kind: 'timestamp', zoned: true })
  expect(rules[4]).toMatchObject({ kind: 'json', nullable: true })
  expect(rules[5]).toMatchObject({ kind: 'decimal', precision: 10, scale: 2 })
})

it('generates matching names for tables that normalize to the same identifier', () => {
  const { model } = parseSQL('CREATE TABLE "test items"(id INTEGER PRIMARY KEY); CREATE TABLE test_items(id INTEGER PRIMARY KEY);')
  const files = generateReact(model)
  expect(files.map(f => f.filename)).toEqual(['TestItemsPage.tsx','TestItemsForm.tsx','TestItemsApi.ts',
    'TestItems2Page.tsx','TestItems2Form.tsx','TestItems2Api.ts'])
  expect(files[3].content).toContain("from './TestItems2Form.js'")
  expect(files[5].content).toContain("from './TestItems2.types.js'")
})

it('uses the referenced table read grant and key for relationship choices', () => {
  const { model } = parseSQL('CREATE TABLE users(uid INT PRIMARY KEY, name TEXT); CREATE TABLE logs(owner INT REFERENCES users(uid));')
  const files = generateReact(model)
  const form = files.find(f => f.filename === 'LogsForm.tsx')!
  expect(form.content).toContain('"permission": "users:read"')
  expect(form.content).toContain('"key": "uid"')
  expect(form.content).toContain('"label": "name"')
  const client = files.find(f => f.filename === 'LogsApi.ts')!
  expect(client.content).toContain('"update": null')
  expect(client.content).toContain('"delete": null')
})
