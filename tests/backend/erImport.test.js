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
const mockQuery = jest.fn()
jest.mock('../../backend/erImport', () => (app, base, services, save) =>
  jest.requireActual('../../backend/erImport')(app, base, { ...services, postgresPool: { query: mockQuery } }, save))
const { app, closeNeo4j } = require('../../backend/server')
const path = '/api/er-designer/import'
const all = ['erd:read', 'erd:create', 'erd:import']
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
  mockQuery.mockReset()
  mockWrite.mockClear()
})
afterAll(closeNeo4j)

it('grants imports to admin via migration', async () => {
  const migration = (await readMigrations()).find(m => m.version === 22)
  expect(migration.statements[0]).toContain("name: 'admin'")
  expect(migration.statements[0]).toContain("name: 'erd:import'")
})

it('requires authentication and all three grants', async () => {
  await request(app).get(path + '/catalog').expect(401)
  for (const grant of all) {
    const agent = await login(all.filter(g => g !== grant))
    await agent.get(path + '/catalog').expect(403)
    await agent.post(path + '/preview').send({}).expect(403)
    await agent.post(path).send({}).expect(403)
  }
  expect(mockQuery).not.toHaveBeenCalled()
})

it('limits reads to catalog queries with bound selection parameters', async () => {
  const agent = await login()
  const selection = { schema: 'public', tables: ['Invoice'] }
  mockQuery.mockResolvedValueOnce({ rows: [{ schema: 'public', name: 'Invoice' }] })
    .mockResolvedValueOnce({ rows: [{ name: 'Invoice', columns: [], constraints: [] }] })
  await agent.get(path + '/catalog').expect(200)
  await agent.post(path + '/preview').send(selection).expect(200)
  expect(mockQuery).toHaveBeenLastCalledWith(expect.stringContaining('pg_catalog.pg_attribute'), ['public', ['Invoice']])
  expect(mockQuery.mock.calls[1][0]).toContain('k.conname')
  expect(mockQuery.mock.calls[1][0]).not.toContain('Invoice')
  await agent.post(path + '/preview').send({ schema: 'public', tables: [] }).expect(400)
  expect(mockQuery).toHaveBeenCalledTimes(2)
})

it('validates and creates a separate model atomically', async () => {
  const agent = await login()
  const table = { id: 't', name: 'Items', x: 0, y: 0, columns: [{ id: 'c', name: 'id', dataType: 'INTEGER', primary: true, nullable: false, unique: false, defaultValue: '' }] }
  const draft = { id: 'existing', name: 'Imported', tables: [table], relationships: [] }
  await agent.post(path).send({ ...draft, tables: [] }).expect(400)
  mockRun.mockImplementationOnce((_query, params) => row({ model: { ...params, revision: 1 } }))
  const result = await agent.post(path).send(draft).expect(201)
  expect(result.body.id).not.toBe('existing')
  expect(result.body.tables).toEqual([table])
  expect(mockRun.mock.calls[1][0]).toContain('CREATE (m:ERModel')
  expect(mockQuery).not.toHaveBeenCalled()
})
