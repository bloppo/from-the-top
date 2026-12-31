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
const mockConnect = jest.fn()
jest.mock('../../backend/erDeployment', () => (app, base, services) =>
  jest.requireActual('../../backend/erDeployment')(app, base, {
    ...services, postgresPool: { query: mockQuery, connect: mockConnect },
  }))
const { app, closeNeo4j } = require('../../backend/server')
const path = '/api/er-designer/deployment/runs'
const all = ['erd:read', 'erd:create', 'erd:import', 'erd:deploy']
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
  mockConnect.mockReset()
  mockWrite.mockClear()
})

afterAll(closeNeo4j)

const { differences } = require('../../backend/erDeploymentHistory')

it('requires all planner and deployment grants for the list, details and drift', async () => {
  await request(app).get(path).expect(401)
  for (const missing of all) {
    const agent = await login(all.filter(p => p !== missing))
    for (const suffix of ['', '/abc', '/abc/drift']) await agent.get(path + suffix).expect(403)
  }
  expect(mockQuery).not.toHaveBeenCalled()
})

it('filters with parameters and returns a page without loading historical SQL', async () => {
  const agent = await login()
  mockQuery.mockResolvedValueOnce({ rows: Array.from({ length: 26 }, (_, id) => ({ id })) })
  const response = await agent.get(path).query({ search: 'Store', outcome: 'failed', offset: 25 })
    .expect('Cache-Control', 'no-store').expect(200)
  expect(response.body.more).toBe(true)
  expect(response.body.items).toHaveLength(25)
  const [sql, args] = mockQuery.mock.calls[0]
  expect(sql).not.toContain('statements')
  expect(sql).toContain('LIMIT 26')
  expect(args).toEqual(['failed', 'Store', 25])
  await agent.get(path).query({ outcome: 'other' }).expect(400)
  await agent.get(path).query({ offset: -1 }).expect(400)
  expect(mockQuery).toHaveBeenCalledTimes(1)
})

it('reads individual runs, handles missing records and keeps internal errors private', async () => {
  const agent = await login()
  const run = { id: 'abc', statements: ['CREATE TABLE example (id INTEGER)'] }
  mockQuery.mockResolvedValueOnce({ rows: [run] }).mockResolvedValueOnce({ rows: [] })
    .mockRejectedValueOnce(Object.assign(new Error('private details'), { code: '42P01' }))
  await agent.get(path + '/abc').expect(200, run)
  expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining('WHERE id = $1'), ['abc'])
  await agent.get(path + '/missing').expect(404)
  const result = await agent.get(path).expect(503)
  expect(result.body.error).toMatch(/migration/)
  expect(result.text).not.toContain('private details')
})

it('compares against the latest committed snapshot of the same database and schema', async () => {
  const agent = await login()
  const base = { id: 'latest', schema: 'shop', recordedAt: '2026-01-01', baseline: [] }
  mockQuery.mockResolvedValueOnce({ rows: [base] })
    .mockResolvedValueOnce({ rows: [{ tables: [{ name: 'Orders', columns: [], constraints: [] }] }] })
  const result = await agent.get(path + '/older/drift').expect(200)
  expect(result.body).toEqual({ id: 'latest', recordedAt: base.recordedAt,
    changes: [{ kind: 'Table', table: 'Orders', change: 'Added' }] })
  expect(mockQuery.mock.calls[0][0]).toContain("outcome = 'committed'")
  expect(mockQuery.mock.calls[0][0]).toContain('ORDER BY recorded_at DESC')
  expect(mockQuery.mock.calls[1][1]).toEqual(['shop'])
  expect(mockQuery.mock.calls.every(([sql]) => sql.startsWith('SELECT'))).toBe(true)
})

it('does not report a clean schema when a baseline or table access is missing', async () => {
  const agent = await login()
  mockQuery.mockResolvedValueOnce({ rows: [{ baseline: null }] })
    .mockResolvedValueOnce({ rows: [{ schema: 'shop', baseline: [] }] })
    .mockResolvedValueOnce({ rows: [{ tables: [], incomplete: true }] })
  await agent.get(path + '/old/drift').expect(409)
  await agent.get(path + '/old/drift').expect(409)
})

it('detects structural changes without exposing stored expressions or treating ordering as drift', () => {
  const before = { name: 'A', columns: [{ name: 'id', type: 'integer', initial: 'private' }, { name: 'old' }],
    constraints: [{ kind: 'f', name: 'ref', definition: 'old target' }, { name: 'unique' }] }
  expect(differences([before], [{ ...before, columns: [...before.columns].reverse() }])).toEqual([])
  const after = { name: 'A', columns: [{ name: 'id', type: 'text', initial: 'new' }, { name: 'extra' }],
    constraints: [{ kind: 'f', name: 'ref', definition: 'new target' }] }
  const changes = differences([before, { name: 'Gone' }], [after])
  expect(changes.map(c => c.change + ' ' + c.kind)).toEqual([
    'Modified Column', 'Removed Column', 'Added Column', 'Modified Foreign key', 'Removed Constraint', 'Removed Table',
  ])
  expect(changes[0].fields).toEqual(['type', 'initial'])
  expect(JSON.stringify(changes)).not.toContain('private')
})
