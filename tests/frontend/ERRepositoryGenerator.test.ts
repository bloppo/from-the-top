/** @jest-environment node */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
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
      column('tenant', true), column('order_id', true), column('customer_id'), column('notes', false, 'JSONB'),
      column('odd"column', false, 'TEXT'), column('created', false, 'DATE'),
    ] },
    { id: 'c', name: 'customers', x: 1, y: 1, columns: [column('id', true)] },
    { id: 'd', name: 'data', x: 2, y: 2, columns: [column('price', false, 'NUMERIC')] },
  ],
  relationships: [{ id: 'fk', source: 'id', target: 'customer_id', cardinality: '1:N' }],
}

function compile() {
  const files = [...generateTypeScript(model), ...generateRepositories(model)]
  const dir = mkdtempSync(join(tmpdir(), 'er-repos-'))
  const tsc = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
  try {
    for (const f of files) writeFileSync(join(dir, f.filename), f.content)
    const result = spawnSync(process.execPath, [tsc, '--strict', '--noUncheckedIndexedAccess', '--skipLibCheck',
      '--module', 'commonjs', '--target', 'ES2022', ...files.map(f => f.filename)],
      { cwd: dir, encoding: 'utf8', windowsHide: true })
    if (result.status !== 0) throw new Error(result.stdout + result.stderr)
    return jest.requireActual(join(dir, 'Orders.repository.js'))
  } finally {
    for (const f of files) {
      rmSync(join(dir, f.filename), { force: true })
      rmSync(join(dir, f.filename.replace(/\.ts$/, '.js')), { force: true })
    }
    rmdirSync(dir)
  }
}

const { OrdersRepository, withTransaction } = compile()
const query = jest.fn()
const repo = new OrdersRepository({ query })
const key = { tenant: 3, order_id: 4 }
beforeEach(() => query.mockReset().mockResolvedValue({ rows: [] }))

it('uses bounded pagination, explicit projections and key order', async () => {
  await repo.findAll(15, 5)
  expect(query).toHaveBeenCalledWith(expect.stringContaining('ORDER BY "tenant", "order_id" LIMIT $1 OFFSET $2'), [15, 5])
  expect(query.mock.calls[0][0]).toContain('"created"::text AS "created"')
  await expect(repo.findAll(-1)).rejects.toThrow()
  await expect(repo.findAll(10, -2)).rejects.toThrow()
  expect(query).toHaveBeenCalledTimes(1)
})

it('binds filters and restricts sorting to generated identifiers', async () => {
  await repo.findAll(12, 2, { filter: { column: 'customer_id', value: 8 }, sort: 'order_id', direction: 'desc' })
  expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE "customer_id" IS NOT DISTINCT FROM $3 ORDER BY "order_id" DESC'), [12, 2, 8])
  await expect(repo.findAll(10, 0, { sort: 'missing' })).rejects.toThrow()
  await expect(repo.findAll(10, 0, { filter: { column: 'missing', value: 1 } })).rejects.toThrow()
  expect(query).toHaveBeenCalledTimes(1)
})

it('binds every component of the key for reads, updates and deletes', async () => {
  query.mockResolvedValue({ rows: [key] })
  expect(await repo.findById(key)).toEqual(key)
  expect(await repo.exists(key)).toBe(true)
  await repo.update(key, { customer_id: 7 })
  expect(query.mock.calls[2]).toEqual([expect.stringContaining('SET "customer_id" = $3 WHERE "tenant" = $1 AND "order_id" = $2'), [3, 4, 7]])
  expect(await repo.delete(key)).toBe(true)
  expect(query.mock.calls[3]).toEqual(['DELETE FROM "orders" WHERE "tenant" = $1 AND "order_id" = $2 RETURNING 1', [3, 4]])
})

it('rejects incomplete keys, key updates, empty changes and unrecognized fields before querying', async () => {
  await expect(repo.delete({ tenant: 1 })).rejects.toThrow()
  await expect(repo.update(key, { tenant: 2 })).rejects.toThrow()
  await expect(repo.update(key, { customer_id: undefined })).rejects.toThrow()
  await expect(repo.create({ surprise: 1 })).rejects.toThrow()
  expect(query).not.toHaveBeenCalled()
})

it('quotes write columns and binds JSON and text independently of SQL', async () => {
  query.mockResolvedValue({ rows: [key] })
  await repo.create({ notes: [1, 2], 'odd"column': "O'Brien" })
  expect(query).toHaveBeenCalledWith(expect.stringContaining('("notes", "odd""column") VALUES ($1, $2)'), ['[1,2]', "O'Brien"])
  await repo.create({})
  expect(query.mock.calls[1][0]).toContain('DEFAULT VALUES')
})

it('supports counts, missing keys and foreign-key lookups', async () => {
  query.mockResolvedValueOnce({ rows: [{ total: '12' }] })
  expect(await repo.count()).toBe(12)
  expect(await repo.findById(key)).toBeNull()
  expect(await repo.exists(key)).toBe(false)
  await repo.findByCustomerId(9, 20, 3)
  expect(query).toHaveBeenLastCalledWith(expect.stringContaining('WHERE "customer_id" IS NOT DISTINCT FROM $1'), [9, 20, 3])
})

it('omits unsafe methods and warns for keyless tables', () => {
  const [, customer, data] = generateRepositories(model)
  expect(customer.content).not.toContain('async update(')
  expect(data.content).not.toMatch(/async (delete|update|exists|findById)\(/)
  expect(data.warnings.join()).toContain('No primary key')
})

it('blocks identifiers that PostgreSQL would truncate', () => {
  const [file] = generateRepositories({ ...model, tables: [{ ...model.tables[0], name: 'x'.repeat(64) }] })
  expect(file.content).toBe('')
  expect(file.warnings.join()).toContain('identifiers')
})

it('uses one acquired client and commits before releasing it', async () => {
  const release = jest.fn()
  const client = { query, release }
  const pool = { connect: jest.fn().mockResolvedValue(client) }
  const value = await withTransaction(pool, async (connection: unknown) => {
    await new OrdersRepository(connection).findById(key)
    return 7
  })
  expect(value).toBe(7)
  expect(pool.connect).toHaveBeenCalledTimes(1)
  expect(query.mock.calls.map(([sql]) => sql)).toEqual(['BEGIN', expect.stringContaining('SELECT'), 'COMMIT'])
  expect(release).toHaveBeenCalledWith(false)
})

it.each([true, false])('preserves the original error when rollback fails (%s)', async fails => {
  const release = jest.fn()
  const pool = { connect: async () => ({ query, release }) }
  if (fails) query.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('rollback failed'))
  await expect(withTransaction(pool, async () => { throw new Error('original') })).rejects.toThrow('original')
  expect(query).toHaveBeenLastCalledWith('ROLLBACK')
  expect(release).toHaveBeenCalledWith(fails)
})
