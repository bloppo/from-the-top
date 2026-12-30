import type { GeneratedFile, Resource } from './types'

function sample(resource: Resource, resources: Resource[], path: string[] = [], budget = { left: 256 }): Record<string, unknown> | null {
  if (--budget.left < 0 || path.includes(resource.name) || path.length > 32) return null
  const body: Record<string, unknown> = {}
  for (const field of resource.fields) {
    if (!field.required) continue
    const values: Record<string, unknown> = {
      String: "O'Brien", Integer: 5, Decimal: 1.5, Boolean: true,
      Date: '2026-05-05', DateTime: '2026-05-05T00:00:00Z', Enum: field.values?.[0],
      UUID: 'f88dc9b7-92d5-4e10-bda6-d720bc4dc057',
    }
    const target = resources.find(r => r.name === field.target)
    const value = target ? sample(target, resources, [...path, resource.name], budget) : values[field.type]
    if (value == null) return null
    body[field.name] = value
  }
  return body
}

export function backendTests(resources: Resource[]): GeneratedFile[] {
  const tests = resources.filter(r => r.kind !== 'type').map(r => {
    const body = sample(r, resources)
    const command = r.kind === 'command'
    const valid = !body ? '' : command ?
      `  await request(app).post(route).send(${JSON.stringify(body)}).expect(501)` :
      `  const body = ${JSON.stringify(body)}
  const created = await request(app).post(route).send(body).expect(201)
  for (const [key, value] of Object.entries(body)) {
    if (typeof value !== 'object') assert.equal(created.body.data[key], value)
  }
  assert.equal(calls[0].write, true)
  assert.ok(calls[0].query.includes('$props'))
  const url = route + '/' + created.body.id
  await request(app).get(route + '/bad-id').expect(400)
  await request(app).get(route).expect(200)
  await request(app).get(url).expect(200)
  await request(app).put(url).send(body).expect(200)
  await request(app).delete(url).expect(204)
  assert.deepEqual(calls.map(c => c.write), [true, false, false, true, true])`
    return `test('${r.name} authorization and validation', async () => {
  const { db, calls } = mockDatabase()
  const route = '${r.route}'
  await request(createApp(db)).post(route).send({}).expect(401)
  await request(createApp(db, async () => 'deny')).post(route).send({}).expect(403)
  const app = createApp(db, async () => 'allow')
  await request(app).post(route).send({ $unknown: true }).expect(400)
  assert.equal(calls.length, 0)
${valid}
})`
  })
  const content = `import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../app.js'
import type { Database } from '../infrastructure/database/connection.js'

function mockDatabase() {
  const calls: { write: boolean; query: string }[] = []
  let saved: { id: unknown; payload: string } | undefined
  const db: Database = {
    async run(write, query, params) {
      calls.push({ write, query })
      if (query.includes('DELETE n')) return [true]
      if (params.props) saved = { id: params.id, payload: (params.props as { payload: string }).payload }
      return saved ? [saved] : []
    },
  }
  return { db, calls }
}

test('unknown routes do not access Neo4j', async () => {
  const { db, calls } = mockDatabase()
  await request(createApp(db)).get('/').expect(404)
  assert.equal(calls.length, 0)
})

${tests.join('\n\n')}
`
  return [{ path: 'tests/api.test.ts', content }]
}
