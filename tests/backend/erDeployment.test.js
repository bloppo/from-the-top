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
  mockConnect.mockReset()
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

const { buildPlan } = require('../../backend/erDeploymentPlan')
const target = { modelId: 'demo-model', schema: 'shop', revision: 3 }
const snapshot = { database: 'test', canCreate: true, readOnly: false, incomplete: false, conflicts: [], tables: [] }
const key = { id: 'a', name: 'id', dataType: 'INTEGER', primary: true, unique: false, nullable: false, defaultValue: '' }
const table = { name: 'Customer', columns: [key] }
const diagram = { tables: [table], relationships: [] }

async function review(saved = diagram, catalog = snapshot) {
  const agent = await login([...all, 'erd:deploy'])
  mockRun.mockResolvedValue(row({ model: { revision: 3, document: JSON.stringify(saved) } }))
  mockQuery.mockResolvedValue({ rows: [catalog] })
  const { body } = await agent.post(path + '/prepare').send(target).expect(200)
  expect(mockConnect).not.toHaveBeenCalled()
  const client = { query: jest.fn().mockResolvedValue({ rows: [snapshot] }), release: jest.fn() }
  mockConnect.mockResolvedValue(client)
  return { agent, client, statements: body.statements, execution: {
    ...target, token: body.token, expiresAt: body.expiresAt, confirmation: 'shop',
  } }
}

it('introduces deployment through the admin migration and enforces the extra grant', async () => {
  const migrations = await require('../../backend/migrate').readMigrations()
  expect(migrations.find(m => m.version === 24).statements[0]).toContain("name: 'erd:deploy'")
  const agent = await login()
  for (const action of ['prepare', 'execute']) await agent.post(path + '/' + action).send(target).expect(403)
  expect(mockConnect).not.toHaveBeenCalled()
})

it('requires the exact target, rejects supplied SQL and checks review expiry', async () => {
  const { agent, execution } = await review()
  for (const change of [{ confirmation: 'SHOP' }, { sql: 'SELECT 1' }, { schema: 'pg_catalog' }]) {
    await agent.post(path + '/execute').send({ ...execution, ...change }).expect(400)
  }
  await agent.post(path + '/execute').send({ ...execution, expiresAt: 0 }).expect(409)
  expect(mockConnect).not.toHaveBeenCalled()
})

it('commits only reviewed statements with an audit event on the same connection', async () => {
  const { agent, execution, client, statements } = await review()
  expect(statements[0]).toContain('CREATE TABLE "shop"."Customer"')
  await agent.post(path + '/execute').send(execution).expect(200, { statementCount: 1 })
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO audit_events'),
    expect.arrayContaining(['erd_deployed', 'artist']))
  expect(client.query).toHaveBeenCalledWith({ text: statements[0], queryMode: 'extended' })
  const calls = client.query.mock.calls
  const insert = calls.findIndex(([sql]) => String(sql).includes('INSERT INTO er_operations.deployment_history'))
  expect(insert).toBeGreaterThan(calls.findIndex(([sql]) => sql.text === statements[0]))
  expect(calls[insert][1]).toEqual(expect.arrayContaining(['committed', JSON.stringify(statements), '[]']))
  expect(client.query).toHaveBeenLastCalledWith('COMMIT')
  expect(client.release).toHaveBeenCalledTimes(1)
})

it.each(['catalog', 'revision', 'token', 'statement', 'audit', 'history'])('rolls back on %s failure', async failure => {
  const { agent, execution, client } = await review()
  if (failure === 'revision') mockRun.mockResolvedValueOnce(row({ model: { revision: 4 } }))
  if (failure === 'token') execution.token = 'changed'
  client.query.mockImplementation(async sql => {
    if ((failure === 'statement' && sql.text) || (failure === 'audit' && String(sql).includes('INSERT INTO audit_events')) ||
        (failure === 'history' && String(sql).includes('INSERT INTO er_operations.deployment_history'))) {
      throw new Error('private details')
    }
    return { rows: [failure === 'catalog' ? { ...snapshot, schemaOid: 123 } : snapshot] }
  })
  const result = await agent.post(path + '/execute').send(execution)
    .expect(['statement', 'audit', 'history'].includes(failure) ? 503 : 409)
  expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO er_operations.deployment_history'),
    expect.arrayContaining(['failed']))
  expect(JSON.stringify(mockQuery.mock.calls)).not.toContain('private details')
  expect(result.text).not.toContain('private details')
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK')
  expect(client.query).not.toHaveBeenCalledWith('COMMIT')
  expect(client.release).toHaveBeenCalledTimes(1)
})

it('checks the catalog again after obtaining table locks and stops if it changed', async () => {
  const extra = { ...key, id: 'b', name: 'value', primary: false, nullable: true }
  const catalog = { ...snapshot, tables: [{ name: table.name, owned: true, columns: [key],
    constraints: [{ kind: 'p', columns: ['id'] }] }] }
  const saved = { ...diagram, tables: [{ ...table, columns: [key, extra] }] }
  const { agent, client, execution } = await review(saved, catalog)
  let locked = false
  client.query.mockImplementation(async sql => {
    if (sql === 'LOCK TABLE ONLY "shop"."Customer" IN ACCESS EXCLUSIVE MODE') locked = true
    return { rows: [locked ? { ...catalog, schemaOid: 20 } : catalog] }
  })
  await agent.post(path + '/execute').send(execution).expect(409)
  expect(locked).toBe(true)
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK')
  expect(client.query.mock.calls.some(([sql]) => sql.text)).toBe(false)
})

it('reports an uncertain commit and removes the connection from the pool', async () => {
  const { agent, client, execution } = await review()
  client.query.mockImplementation(async sql => {
    if (sql === 'COMMIT') throw new Error('Connection lost')
    return { rows: [snapshot] }
  })
  const response = await agent.post(path + '/execute').send(execution).expect(503)
  expect(response.body.error).toMatch(/Commit unconfirmed/)
  const success = client.query.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO er_operations.deployment_history'))
  const uncertain = mockQuery.mock.calls.find(([sql]) => sql.includes('INSERT INTO er_operations.deployment_history'))
  expect(uncertain[1][0]).toBe(success[1][0])
  expect(uncertain[1]).toContain('unknown')
  expect(uncertain[0]).toContain('ON CONFLICT (id) DO NOTHING')
  expect(client.release).toHaveBeenCalledWith(true)
})

it('limits changes to existing tables and rejects infrastructure targets and invalid types', () => {
  const live = { ...snapshot, tables: [{ name: table.name, owned: true, columns: [key],
    constraints: [{ kind: 'p', columns: ['id'] }] }] }
  const extra = { ...key, id: 'b', name: 'value', primary: false, nullable: true }
  const plan = columns => buildPlan({ ...diagram, tables: [{ ...table, columns }] }, 'shop', live)
  expect(plan([key, extra]).statements).toEqual(['ALTER TABLE ONLY "shop"."Customer" ADD COLUMN "value" INTEGER'])
  expect(() => plan([{ ...key, dataType: 'TEXT' }])).toThrow(/match/)
  expect(() => plan([key, { ...extra, nullable: false }])).toThrow(/nullable/)
  expect(() => plan([key, { ...extra, dataType: 'MYSTERY' }])).toThrow(/Unsupported/)
  expect(() => plan([key, { ...extra, defaultValue: '5' }])).toThrow(/nullable/)
  for (const name of ['app_sessions', 'audit_events', 'deployment_history']) {
    expect(() => buildPlan({ ...diagram, tables: [{ ...table, name }] }, 'shop', snapshot)).toThrow(/protected/)
  }
})

it('adds foreign keys after both new tables and quotes identifiers and literals', () => {
  const fk = { ...key, id: 'b', name: 'customer', primary: false }
  const text = { ...fk, id: 'c', dataType: 'TEXT', name: 'note', defaultValue: "O'Brien" }
  const plan = buildPlan({ tables: [table, { name: 'Order"Item', columns: [fk, text] }],
    relationships: [{ source: 'a', target: 'b', cardinality: '1:N' }] }, 'shop', snapshot)
  expect(plan.statements[1]).toContain('"Order""Item"')
  expect(plan.statements[1]).toContain("E'O''Brien'")
  expect(plan.statements[2]).toContain('FOREIGN KEY ("customer") REFERENCES "shop"."Customer" ("id")')
})
