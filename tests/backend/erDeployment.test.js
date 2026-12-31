const request = require('supertest')
const { scryptSync } = require('node:crypto')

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
jest.mock('../../backend/erDeployment', () => (app, base, services) =>
  jest.requireActual('../../backend/erDeployment')(app, base, { ...services, postgresPool: { query: mockQuery } }))
const { app, closeNeo4j } = require('../../backend/server')
const path = '/api/er-designer/deployment'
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

const selection = { schema: 'public', tables: ['Invoice'] }

it('requires authentication and all metadata grants before reading PostgreSQL', async () => {
  await request(app).get(path + '/schemas').expect(401)
  for (const missing of all) {
    const agent = await login(all.filter(g => g !== missing))
    await agent.get(path + '/schemas').expect(403)
    await agent.post(path + '/check').send(selection).expect(403)
  }
  expect(mockQuery).not.toHaveBeenCalled()
})

it('binds names as parameters, reads catalog metadata only and never runs submitted SQL', async () => {
  const agent = await login()
  const snapshot = { database: 'demo', readOnly: false, canCreate: true, incomplete: false, conflicts: [], tables: [] }
  mockQuery.mockResolvedValueOnce({ rows: [{ name: 'public' }] }).mockResolvedValueOnce({ rows: [snapshot] })
  await agent.get(path + '/schemas').expect(200, ['public'])
  await agent.post(path + '/check').send({ ...selection, sql: 'SELECT 12345' }).expect('Cache-Control', 'no-store').expect(200, snapshot)
  expect(mockQuery).toHaveBeenCalledTimes(2)
  const [sql, args] = mockQuery.mock.calls[1]
  expect(args).toEqual(['public', ['Invoice']])
  expect(sql).toContain('pg_catalog.pg_constraint')
  expect(sql).toContain('pg_catalog.pg_attribute')
  // pg returns name[] as a string, while text[] produces the array the planner expects.
  expect(sql).toContain('ARRAY(SELECT t.relname::text')
  expect(sql).not.toMatch(/12345|Invoice|public|;/)
  expect(mockWrite).not.toHaveBeenCalled()
})

it('rejects invalid input, inaccessible schemas and incomplete inventories', async () => {
  const agent = await login()
  const check = body => agent.post(path + '/check').send(body)
  await check({ ...selection, schema: 'bad\nname' }).expect(400)
  await check({ ...selection, tables: [] }).expect(400)
  await check({ ...selection, tables: Array(201).fill('table') }).expect(400)
  expect(mockQuery).not.toHaveBeenCalled()
  mockQuery.mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [{ incomplete: true }] })
    .mockResolvedValueOnce({ rows: [{ tables: Array(201) }] })
    .mockRejectedValueOnce(new Error('private database detail'))
  await check(selection).expect(404)
  await check(selection).expect(409)
  await check(selection).expect(400)
  const response = await check(selection).expect(503)
  expect(response.text).not.toContain('private database detail')
})
