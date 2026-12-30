const request = require('supertest')
const { scryptSync } = require('node:crypto')
const { readMigrations } = require('../../backend/migrate')

const mockRun = jest.fn()
const mockWrite = jest.fn(callback => callback({ run: mockRun }))
jest.mock('neo4j-driver', () => ({
  auth: { basic: jest.fn() },
  driver: () => ({
    session: () => ({ run: mockRun, executeWrite: mockWrite, close: jest.fn() }),
    close: jest.fn(),
  }),
}))
process.env.NEO4J_PASSWORD = 'test'
const { app, closeNeo4j } = require('../../backend/server')
const path = '/api/er-designer'
const all = ['erd:read', 'erd:create', 'erd:update', 'erd:delete']
const row = data => ({ records: [{ get: key => data[key] }] })
const passwordSalt = 'aabbccdd'
const passwordHash = scryptSync('test', Buffer.from(passwordSalt, 'hex'), 64).toString('hex')

async function login(permissions = all) {
  mockRun.mockResolvedValueOnce(row({ role: 'designer', permissions, passwordSalt, passwordHash }))
  const agent = request.agent(app)
  await agent.post('/api/login').send({ username: 'artist', password: 'test' }).expect(200)
  return agent
}

beforeEach(() => {
  mockRun.mockReset()
  mockWrite.mockClear()
})
afterAll(closeNeo4j)

const model = { id: 'sample', name: 'Test', revision: 1, document: '{"tables":[],"relationships":[]}' }
const table = { id: 'orders', name: 'Orders', x: 0, y: 0, columns: [] }
const draft = { name: 'Test', revision: 1, tables: [table], relationships: [] }

it('seeds a linked example and admin grants in V021', async () => {
  const { statements } = (await readMigrations()).find(m => m.version === 21)
  for (const permission of all) expect(statements[2]).toContain(permission)
  expect(statements[2]).toContain("name: 'admin'")
  expect(statements[3]).toContain('OrderItems')
})

it('guards the API and checks additions inside an update', async () => {
  await request(app).get(path).expect(401)
  const agent = await login(['erd:read', 'erd:update'])
  await agent.post(path).send({ name: 'Test' }).expect(403)
  await agent.delete(path + '/sample').expect(403)
  mockRun.mockResolvedValueOnce(row({ model }))
  await agent.put(path + '/sample').send(draft).expect(403)
})

it('checks revisions, duplicate names and dangling relationships', async () => {
  const agent = await login()
  mockRun.mockResolvedValue(row({ model }))
  await agent.put(path + '/sample').send({ ...draft, revision: 0 }).expect(409)
  await agent.put(path + '/sample').send({ ...draft, tables: [table, { ...table, id: 'two' }] }).expect(400)
  await agent.put(path + '/sample').send({ ...draft, relationships: [{ id: 'missing' }] }).expect(400)
})

it('requires delete permission to remove a table even with update access', async () => {
  const agent = await login(['erd:read', 'erd:update'])
  mockRun.mockResolvedValueOnce(row({ model: { ...model, document: JSON.stringify(draft) } }))
  await agent.put(path + '/sample').send({ ...draft, tables: [] }).expect(403)
})

it.each(['1:1', '1:N', 'M:N'])('saves a valid %s relationship', async cardinality => {
  const agent = await login()
  const column = { name: 'id', dataType: 'UUID', primary: true, nullable: false, unique: false, defaultValue: '' }
  const tables = ['customers', 'orders'].map(id => ({
    ...table, id, name: id, columns: [{ ...column, id: id + '_id' }],
  }))
  const relationships = [{ id: 'link', source: 'customers_id', target: 'orders_id', cardinality }]
  mockRun.mockResolvedValueOnce(row({ model })).mockImplementationOnce((_query, params) => row({ model: { ...params, revision: 2 } }))
  const result = await agent.put(path + '/sample').send({ ...draft, tables, relationships }).expect(200)
  expect(result.body.relationships).toEqual(relationships)
})

it('validates documentation and prevents unauthorized description changes', async () => {
  const reader = await login(['erd:read'])
  mockRun.mockResolvedValue(row({ model }))
  const original = { ...draft, tables: [] }
  await reader.put(path + '/sample').send({ ...original, description: 'New' }).expect(403)
  await reader.put(path + '/sample').send({ ...original, description: 'x'.repeat(1001) }).expect(400)
  await reader.put(path + '/sample').send({ ...draft, tables: [{ ...table, description: 12 }] }).expect(400)
})

it('persists table documentation changes as an edit distinct from layout saves', async () => {
  const agent = await login(['erd:read', 'erd:update'])
  mockRun.mockResolvedValueOnce(row({ model: { ...model, document: JSON.stringify(draft) } }))
    .mockImplementationOnce((_query, params) => row({ model: { ...params, revision: 2 } }))
  const result = await agent.put(path + '/sample').send({ ...draft, tables: [{ ...table, description: 'Purchases' }] }).expect(200)
  expect(result.body.tables[0].description).toBe('Purchases')
  expect(mockRun.mock.calls[3][1].kind).toBe('documentation')
})

it('stores a diagram in a write transaction', async () => {
  const agent = await login()
  mockRun.mockResolvedValueOnce(row({ model })).mockImplementationOnce((_query, params) => row({ model: { ...params, revision: 2 } }))
  const result = await agent.put(path + '/sample').send(draft).expect(200)
  expect(result.body.tables).toEqual([table])
  expect(mockWrite).toHaveBeenCalled()
  expect(mockRun).toHaveBeenLastCalledWith(expect.stringContaining('CREATE (:ERVersion'), expect.objectContaining({
    actor: 'artist', kind: 'edit', description: expect.stringContaining('tables +1'),
  }))
})
