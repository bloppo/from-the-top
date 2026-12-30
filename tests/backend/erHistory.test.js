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

const history = path + '/shop/history'
const table = { id: 't', name: 'Items', x: 0, y: 0, columns: [] }
const model = (revision, tables = []) => row({ model: {
  id: 'shop', revision, name: 'Shop', document: JSON.stringify({ tables, relationships: [] }),
} })

it('initializes existing models once with a unique revision per model', async () => {
  const migration = (await readMigrations()).find(m => m.version === 23)
  expect(migration.statements[0]).toContain('(v.modelId, v.revision) IS UNIQUE')
  expect(migration.statements[1]).toContain('MERGE (v:ERVersion')
})

it('protects history, snapshots, restores and copies', async () => {
  await request(app).get(history).expect(401)
  const blocked = await login(['erd:update'])
  await blocked.get(history).expect(403)
  const reader = await login(['erd:read'])
  mockRun.mockResolvedValueOnce(row({ version: { revision: 1 } }))
  await reader.get(history).expect(200, [{ revision: 1 }])
  mockRun.mockResolvedValueOnce(model(1))
  await reader.get(history + '/1').expect(200)
  await reader.post(history).expect(403)
  await reader.post(history + '/1/restore').expect(403)
  await reader.post(history + '/1/duplicate').expect(403)
})

it('checks the current revision and the permissions needed by restored elements', async () => {
  const editor = await login(['erd:read', 'erd:update'])
  const restore = revision => editor.post(history + '/1/restore').send({ revision })
  mockRun.mockResolvedValueOnce(model(1)).mockResolvedValueOnce(model(3))
  await restore(2).expect(409)
  mockRun.mockResolvedValueOnce(model(1)).mockResolvedValueOnce(model(3, [table]))
  await restore(3).expect(403)
  mockRun.mockResolvedValueOnce(model(1, [table])).mockResolvedValueOnce(model(3))
  await restore(3).expect(403)
})

it('saves a named snapshot of the locked model and ignores client data', async () => {
  const agent = await login()
  mockRun.mockResolvedValueOnce(model(2))
  await agent.post(history).send({ revision: 2, label: ' ' }).expect(400)
  mockRun.mockResolvedValueOnce(model(2)).mockResolvedValueOnce(model(3))
  await agent.post(history).send({ revision: 2, label: 'Release', notes: 'v1', tables: [table] }).expect(200)
  expect(JSON.parse(mockRun.mock.calls.at(-2)[1].document).tables).toEqual([])
  expect(mockRun).toHaveBeenLastCalledWith(expect.stringContaining('CREATE (:ERVersion'), expect.objectContaining({
    actor: 'artist', kind: 'snapshot', label: 'Release', notes: 'v1',
  }))
})

it('restores the historical document into a new revision', async () => {
  const agent = await login()
  mockRun.mockResolvedValueOnce(model(1, [table])).mockResolvedValueOnce(model(3)).mockResolvedValueOnce(model(4, [table]))
  const result = await agent.post(history + '/1/restore').send({ revision: 3 }).expect(200)
  expect(result.body.revision).toBe(4)
  expect(JSON.parse(mockRun.mock.calls[3][1].document).tables).toEqual([table])
  expect(mockRun.mock.calls[4][1].kind).toBe('restore')
  expect(mockWrite).toHaveBeenCalledTimes(1)
})

it('copies an existing version under an independent ID with create access', async () => {
  const agent = await login(['erd:read', 'erd:create'])
  mockRun.mockResolvedValueOnce(model(1)).mockImplementationOnce((_query, params) => row({ model: { ...params, revision: 1 } }))
  const { body } = await agent.post(history + '/1/duplicate').send({ name: 'Copy' }).expect(201)
  expect(body.id).not.toBe('shop')
  expect(body.name).toBe('Copy')
})

it('does not report success when history storage fails', async () => {
  const agent = await login()
  mockRun.mockResolvedValueOnce(model(1)).mockRejectedValueOnce(new Error('failed'))
  await agent.post(path).send({ name: 'Shop' }).expect(503)
})
