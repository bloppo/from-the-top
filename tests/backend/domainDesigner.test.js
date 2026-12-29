const request = require('supertest')
const { randomUUID, scryptSync } = require('node:crypto')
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
const path = '/api/domain-designer'
const all = ['designer:read', 'designer:create', 'designer:update', 'designer:delete']
const project = { kind: 'project', name: 'Commerce', id: randomUUID() }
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

it('provisions unique identifiers and sibling names and grants only admin by default', async () => {
  const { statements } = (await readMigrations()).find(m => m.version === 17)
  expect(statements[0]).toContain('m.id IS UNIQUE')
  expect(statements[1]).toContain('(m.parentId, m.nameKey) IS UNIQUE')
  expect(statements[2]).toContain("MATCH (admin:Role {name: 'admin'})")
  for (const grant of all) expect(statements[2]).toContain(grant)
})

it('requires a session, read permission and separate write permissions', async () => {
  await request(app).get(path).expect(401)
  const noRead = await login(['designer:create'])
  await noRead.get(path).expect(403)
  await noRead.post(path).send(project).expect(403)
  const reader = await login(['designer:read'])
  mockRun.mockResolvedValueOnce(row({ model: project }))
  await reader.get(path).expect(200, [project])
  await reader.post(path).send(project).expect(403)
  await reader.put(path + '/' + project.id).send(project).expect(403)
  await reader.delete(path + '/' + project.id).expect(403)
  expect(mockWrite).not.toHaveBeenCalled()
})

it('validates names, parents, model kinds and domain types', async () => {
  const agent = await login()
  for (const invalid of [
    { ...project, name: '   ' }, { ...project, name: 'a'.repeat(101) },
    { ...project, kind: 'constructor' }, { ...project, kind: 'context' },
    { ...project, parentId: project.id }, { ...project, kind: 'domain', parentId: project.id, classification: 'Other' },
  ]) await agent.post(path).send(invalid).expect(400)
  expect(mockRun).toHaveBeenCalledTimes(1)
})

it('creates a linked domain with normalized sibling name and handles conflicts', async () => {
  const agent = await login()
  const domain = { parentId: project.id, name: '  Orders  ', kind: 'domain', classification: 'Core' }
  mockRun.mockImplementationOnce(async (_query, params) => row({ model: params.model }))
  const { body } = await agent.post(path).send(domain).expect(201)
  expect(body.name).toBe('Orders')
  expect(mockRun).toHaveBeenLastCalledWith(expect.stringContaining('[:HAS_DOMAIN]'),
    expect.objectContaining({ model: expect.objectContaining({ nameKey: 'orders', parentId: project.id }) }))
  mockRun.mockRejectedValueOnce({ code: 'Neo.ClientError.Schema.ConstraintValidationFailed' })
  await agent.post(path).send(domain).expect(409)
  mockRun.mockResolvedValueOnce({ records: [] })
  await agent.post(path).send(domain).expect(404)
})

it('updates fields without accepting a new parent, kind or identifier', async () => {
  const agent = await login()
  const model = { ...project, kind: 'context' }
  mockRun.mockResolvedValueOnce(row({ model })).mockResolvedValueOnce(row({ model }))
  await agent.put(path + '/' + model.id).send({ ...project, responsibilities: 'Ship', parentId: randomUUID() }).expect(200)
  const { fields } = mockRun.mock.calls.at(-1)[1]
  expect(fields.responsibilities).toBe('Ship')
  for (const key of ['id', 'kind', 'parentId']) expect(fields).not.toHaveProperty(key)
  expect(mockWrite).toHaveBeenCalledTimes(1)
})

it('blocks nonempty deletion, deletes only leaves and handles missing records', async () => {
  const agent = await login()
  const url = path + '/' + project.id
  mockRun.mockResolvedValueOnce(row({ model: project, hasChildren: true }))
  await agent.delete(url).expect(409)
  expect(mockRun).toHaveBeenCalledTimes(2)
  mockRun.mockResolvedValueOnce(row({ model: project, hasChildren: false })).mockResolvedValueOnce({ records: [] })
  await agent.delete(url).expect(204)
  expect(mockRun.mock.calls.at(-1)[0]).not.toContain('DETACH')
  mockRun.mockResolvedValueOnce({ records: [] })
  await agent.delete(url).expect(404)
  mockRun.mockRejectedValueOnce(new Error('offline'))
  await agent.get(path).expect(503)
})

it('sets the first entity as root and transfers the root within a write transaction', async () => {
  const agent = await login()
  const model = { kind: 'entity', id: randomUUID(), parentId: randomUUID(), name: 'Piece' }
  const root = { ...model, rootFor: model.parentId }
  mockRun.mockResolvedValueOnce(row({ members: 0 })).mockResolvedValueOnce(row({ model }))
    .mockResolvedValueOnce(row({})).mockResolvedValueOnce(row({ model: root }))
  await agent.post(path).send(model).expect(201, root)
  expect(mockRun.mock.calls.at(-1)[0]).toContain('CREATE (a)-[:HAS_ROOT]')
  mockRun.mockResolvedValueOnce(row({ model })).mockResolvedValueOnce(row({ members: 2 }))
    .mockResolvedValueOnce(row({ model })).mockResolvedValueOnce(row({})).mockResolvedValueOnce(row({ model: root }))
  await agent.put(path + '/' + model.id).send({ name: model.name, makeRoot: true }).expect(200, root)
  expect(mockRun.mock.calls.at(-2)[0]).toContain('REMOVE old.rootFor')
  expect(mockWrite).toHaveBeenCalledTimes(2)
  mockRun.mockResolvedValueOnce(row({ model: root })).mockResolvedValueOnce(row({ members: 2 }))
  await agent.delete(path + '/' + model.id).expect(409)
})

it('validates attribute defaults, identity, type scope and references', async () => {
  const agent = await login()
  const field = { kind: 'attribute', parentId: randomUUID(), name: 'side', dataType: 'Enum', enumValues: 'red,black' }
  for (const invalid of [
    { enumValues: 'red,red' }, { defaultValue: 'blue' }, { required: 'true' },
    { dataType: 'Integer', defaultValue: '2.5' }, { dataType: 'Date', defaultValue: '2026-02-30' },
  ]) await agent.post(path).send({ ...field, ...invalid }).expect(400)
  mockRun.mockResolvedValueOnce(row({ kind: 'valueObject' }))
  await agent.post(path).send({ ...field, identifier: true }).expect(400)
  mockRun.mockResolvedValueOnce(row({ kind: 'entity', contextId: 'one' })).mockResolvedValueOnce(row({ contextId: 'two' }))
  await agent.post(path).send({ ...field, dataType: 'Custom', typeId: randomUUID() }).expect(400)
  mockRun.mockResolvedValueOnce(row({ model: project, referenced: true }))
  await agent.delete(path + '/' + project.id).expect(409)
  mockRun.mockResolvedValueOnce(row({ kind: 'entity' }))
    .mockImplementationOnce(async (_query, params) => row({ model: params.model }))
  const result = await agent.post(path).send({ ...field, dataType: 'UUID', identifier: true }).expect(201)
  expect(result.body).toMatchObject({ required: true, unique: true, identifier: true })
})

it('writes behavior edges in the model transaction and rejects invalid targets', async () => {
  const agent = await login()
  const model = { kind: 'behavior', name: 'Jump', id: randomUUID(), parentId: randomUUID() }
  const id = randomUUID()
  const body = { ...model, links: [id] }
  mockRun.mockResolvedValueOnce(row({ model })).mockResolvedValueOnce(row({ id, kind: 'event' }))
    .mockResolvedValueOnce(row({})).mockResolvedValueOnce(row({}))
  await agent.post(path).send(body).expect(201, body)
  expect(mockWrite).toHaveBeenCalledTimes(1)
  expect(mockRun.mock.calls.at(-3)[1]).toEqual({ links: [id], parentId: model.parentId })
  expect(mockRun.mock.calls.at(-1)[0]).toContain('[:EMITS]')
  for (const invalid of [{ records: [] }, row({ id, kind: 'command' })]) {
    mockRun.mockResolvedValueOnce(row({ model })).mockResolvedValueOnce(invalid)
    await agent.post(path).send(body).expect(400)
  }
  mockRun.mockResolvedValueOnce(row({ model, referenced: true }))
  await agent.delete(path + '/' + model.id).expect(409)
})

it('restricts typed parameters to valid owners and directions', async () => {
  const agent = await login()
  const field = { kind: 'parameter', name: 'legal', parentId: randomUUID(), dataType: 'Boolean', direction: 'Output' }
  await agent.post(path).send({ ...field, direction: 'Both' }).expect(400)
  mockRun.mockResolvedValueOnce({ records: [] })
  await agent.post(path).send(field).expect(400)
  expect(mockRun.mock.calls.at(-1)[1].owners).toEqual(['command', 'behavior', 'event'])
  mockRun.mockResolvedValueOnce(row({ kind: 'behavior' }))
  await agent.post(path).send({ ...field, identifier: true }).expect(400)
  mockRun.mockResolvedValueOnce(row({ kind: 'behavior' })).mockResolvedValueOnce(row({ model: field }))
  await agent.post(path).send(field).expect(201, field)
})

it('protects and validates layout writes and rejects a partial match', async () => {
  const url = path + '/layouts/' + project.id + '/contexts'
  const position = { id: randomUUID(), x: 12, y: -3 }
  await request(app).get(url).expect(401)
  const reader = await login(['designer:read'])
  mockRun.mockResolvedValueOnce(row({ position }))
  await reader.get(url).expect(200, [position])
  await reader.put(url).send({ positions: [position] }).expect(403)
  const agent = await login()
  for (const positions of [[], [position, position], [{ ...position, x: '12' }], [{ ...position, id: 'bad' }]]) {
    await agent.put(url).send({ positions }).expect(400)
  }
  expect(mockWrite).not.toHaveBeenCalled()
  mockRun.mockResolvedValueOnce({ records: [] })
  await agent.put(url).send({ positions: [position] }).expect(409)
  mockRun.mockResolvedValueOnce(row({ id: position.id }))
  await agent.put(url).send({ positions: [position] }).expect(204)
  expect(mockRun.mock.calls.at(-1)[1]).toMatchObject({ projectId: project.id, view: 'contexts', allowed: ['context'] })
})

it('links contexts within a project and blocks missing or self references', async () => {
  const agent = await login()
  const model = { ...project, kind: 'context', parentId: randomUUID() }
  const url = path + '/' + model.id
  const target = randomUUID()
  const edit = () => mockRun.mockResolvedValueOnce(row({ model })).mockResolvedValueOnce(row({ model }))
  edit()
  await agent.put(url).send({ name: model.name, links: [model.id] }).expect(400)
  edit().mockResolvedValueOnce({ records: [] })
  await agent.put(url).send({ name: model.name, links: [target] }).expect(400)
  edit().mockResolvedValueOnce(row({ id: target, kind: 'context' })).mockResolvedValueOnce(row({})).mockResolvedValueOnce(row({}))
  await agent.put(url).send({ name: model.name, links: [target] }).expect(200)
  expect(mockRun.mock.calls.at(-1)[0]).toContain('[:DEPENDS_ON]')
})
