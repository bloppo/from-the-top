/** @jest-environment node */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { generateAPIs } from '../../src/er-designer/apiGenerator'
import { createRequire } from 'node:module'
import { generateRepositories } from '../../src/er-designer/repositoryGenerator'
import { generateTypeScript } from '../../src/er-designer/typescriptGenerator'
import type { Column, Model } from '../../src/er-designer/types'

const column = (name: string, primary = false, dataType = 'INTEGER'): Column => ({
  id: name, name, dataType, primary, nullable: false, unique: false, defaultValue: '',
})
const model: Model = {
  id: 'm', name: 'Shop', revision: 1,
  tables: [
    { id: 't', name: 'orders', x: 0, y: 0, columns: [
      column('tenant', true), column('order_id', true), column('customer_id'), { ...column('notes', false, 'JSONB'), nullable: true },
      { ...column('label', false, 'VARCHAR(8)'), nullable: true }, column('created', false, 'DATE'),
      { ...column('cost', false, 'NUMERIC(5,2)'), defaultValue: '0' },
    ] },
    { id: 'c', name: 'customers', x: 1, y: 1, columns: [column('id', true)] },
    { id: 'd', name: 'data', x: 2, y: 2, columns: [column('price', false, 'NUMERIC')] },
  ],
  relationships: [{ id: 'fk', source: 'id', target: 'customer_id', cardinality: '1:N' }],
}

function compile() {
  const files = [...generateTypeScript(model), ...generateRepositories(model), ...generateAPIs(model)]
  const dir = mkdtempSync(join(tmpdir(), 'er-repos-'))
  const tsc = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
  try {
    for (const f of files) writeFileSync(join(dir, f.filename), f.content)
    const result = spawnSync(process.execPath, [tsc, '--strict', '--noUncheckedIndexedAccess', '--skipLibCheck',
      '--module', 'commonjs', '--target', 'ES2022', ...files.map(f => f.filename)],
      { cwd: dir, encoding: 'utf8', windowsHide: true })
    if (result.status !== 0) throw new Error(result.stdout + result.stderr)
    return jest.requireActual(join(dir, 'Orders.api.js'))
  } finally {
    for (const f of files) {
      rmSync(join(dir, f.filename), { force: true })
      rmSync(join(dir, f.filename.replace(/\.ts$/, '.js')), { force: true })
    }
    rmdirSync(dir)
  }
}


const express = createRequire(join(process.cwd(), 'backend', 'package.json'))('express')
const request = jest.requireActual('supertest')
const { registerOrdersApi } = compile()
const root = '/api/orders'
const entry = root + '/key/1/42'
const key = { tenant: 1, order_id: 42 }
const order = { ...key, customer_id: 17, created: '2026-12-30' }
const repo = {
  findAll: jest.fn(), findById: jest.fn(), findByCustomerId: jest.fn(),
  create: jest.fn(), update: jest.fn(), delete: jest.fn(),
}

function api(permission = 'read') {
  const app = express()
  app.use(express.json())
  registerOrdersApi(app, repo, {
    requireAuthentication: (_req: unknown, res: any, next: () => void) => permission ? next() : res.status(401).end(),
    requirePermission: (name: string) => (_req: unknown, res: any, next: () => void) =>
      name === 'orders:' + permission ? next() : res.status(403).end(),
    updateFields: ['customer_id','label','cost','created'],
  })
  return request(app)
}

beforeEach(() => jest.resetAllMocks())

it('protects generated endpoints before accessing the repository', async () => {
  await api('').get(root).expect(401)
  await api().delete(entry).expect(403)
  await api().post(root).send(order).expect(403)
  expect(repo.findAll).not.toHaveBeenCalled()
  expect(repo.delete).not.toHaveBeenCalled()
  expect(repo.create).not.toHaveBeenCalled()
})

it('validates and converts filter, sorting and pagination parameters', async () => {
  repo.findAll.mockResolvedValue([order])
  await api().get(root + '?limit=12&offset=2&filter=customer_id&value=17&sort=created&direction=desc').expect(200, [order])
  expect(repo.findAll).toHaveBeenCalledWith(12, 2, { filter: { column: 'customer_id', value: 17 }, sort: 'created', direction: 'desc' })
  for (const query of ['limit=0','limit=1001','sort=unknown','filter=created','value=42','offset=-1','sort=notes','limit=2&limit=3']) {
    await api().get(root + '?' + query).expect(400)
  }
  expect(repo.findAll).toHaveBeenCalledTimes(1)
})

it('handles typed composite keys and relationship lookups', async () => {
  repo.findById.mockResolvedValueOnce(order).mockResolvedValueOnce(null)
  await api().get(entry).expect(200, order)
  expect(repo.findById).toHaveBeenCalledWith(key)
  await api().get(entry).expect(404)
  await api().get(root + '/key/1/bad').expect(400)
  repo.findByCustomerId.mockResolvedValue([order])
  await api().get(root + '/by-customer/17').expect(200, [order])
  expect(repo.findByCustomerId).toHaveBeenCalledWith(17, 50, 0)
})

it('validates create payloads including nullable, defaulted and unknown fields', async () => {
  repo.create.mockResolvedValue(order)
  await api('create').post(root).send({ ...order, label: null }).expect(201, order)
  for (const patch of [{ unexpected: 1 }, { tenant: null }, { customer_id: '17' }, { cost: '1000.00' },
    { label: 'more than eight' }, { created: '2026-02-30' }, { created: undefined }]) {
    await api('create').post(root).send({ ...order, ...patch }).expect(400)
  }
  expect(repo.create).toHaveBeenCalledTimes(1)
})

it('rejects empty, protected and key fields, and handles successful writes', async () => {
  for (const body of [{}, { notes: {} }, { tenant: 2 }]) await api('update').patch(entry).send(body).expect(400)
  repo.update.mockResolvedValue(order)
  await api('update').patch(entry).send({ cost: '12.50' }).expect(200)
  expect(repo.update).toHaveBeenCalledWith(key, { cost: '12.50' })
  repo.delete.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  await api('delete').delete(entry).expect(204)
  await api('delete').delete(entry).expect(404)
  expect(repo.delete).toHaveBeenCalledWith(key)
})

it('returns conflicts and generic failures without exposing database messages', async () => {
  repo.create.mockRejectedValueOnce({ code: '23505', message: 'private' }).mockRejectedValueOnce(new Error('private'))
  await api('create').post(root).send(order).expect(409, { error: 'Record conflict.' })
  await api('create').post(root).send(order).expect(500, { error: 'Request failed.' })
})
