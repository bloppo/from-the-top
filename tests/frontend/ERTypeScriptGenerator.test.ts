/** @jest-environment node */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { generateTypeScript } from '../../src/er-designer/typescriptGenerator'
import type { Column, Model } from '../../src/er-designer/types'

function column(name: string, dataType: string, flags: Partial<Column> = {}): Column {
  return { id: name, name, dataType, primary: false, nullable: false, unique: false, defaultValue: '', ...flags }
}

const model: Model = {
  id: '1', name: 'Sales', revision: 4, relationships: [],
  tables: [{ id: 'orders', name: 'orders', description: 'Customer orders', x: 0, y: 0, columns: [
    column('id', 'UUID', { primary: true, defaultValue: 'gen_random_uuid()' }),
    column('account', 'BIGINT', { primary: true }),
    column('amount', 'DECIMAL(10, 2)', { businessDefinition: 'Gross amount' }),
    column('active', 'BOOLEAN', { defaultValue: 'true' }),
    column('due date', 'DATE', { nullable: true }),
    column('qty', 'INTEGER'),
    column('details', 'JSONB', { nullable: true }),
  ] }],
}

function compile(source: string) {
  const dir = mkdtempSync(join(tmpdir(), 'er-types-'))
  const file = join(dir, 'generated.ts')
  const tsc = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
  try {
    writeFileSync(file, source)
    const result = spawnSync(process.execPath, [tsc, '--strict', '--noEmit', '--skipLibCheck', '--target', 'ES2022', 'generated.ts'],
      { cwd: dir, encoding: 'utf8', windowsHide: true })
    expect(result.stdout + result.stderr).toBe('')
    expect(result.status).toBe(0)
  } finally {
    rmSync(file, { force: true })
    rmdirSync(dir)
  }
}

it('compiles strict row, create and patch contracts with composite keys and exact numeric strings', () => {
  const [file] = generateTypeScript(model)
  expect(file.filename).toBe('Orders.types.ts')
  expect(file.content).toContain('Customer orders')
  expect(file.content).toContain('Gross amount')
  expect(file.warnings).toEqual([])
  compile(file.content + `
    const create: CreateOrders = { account: '42', amount: '0.10', qty: 1 }
    const patch: UpdateOrders = { "due date": null, active: true, details: { a: [true, null] } }
    // @ts-expect-error account has no default
    const missing: CreateOrders = { amount: '1', qty: 2 }
    // @ts-expect-error cannot patch the second key
    const key: UpdateOrders = { account: '1' }
    // @ts-expect-error cannot patch the first key
    const id: UpdateOrders = { id: '2' }
    // @ts-expect-error non-nullable boolean
    const invalid: UpdateOrders = { active: null }
    // @ts-expect-error precision is preserved as text
    const money: OrdersRow['amount'] = 0.1
  `)
})

it('handles unsafe names, comments, unknown types and filename collisions', () => {
  const tables = ['9 things','9-things','CON','帳'].map((name, i) => ({
    ...model.tables[0], name, id: String(i), description: '*/ export const injected = true /*',
    columns: [column('odd"name', 'GEOMETRY')],
  }))
  const files = generateTypeScript({ ...model, tables })
  expect(new Set(files.map(f => f.filename.toLowerCase())).size).toBe(4)
  expect(files[2].filename).toBe('TableCON.types.ts')
  expect(files[0].warnings.join()).toContain('GEOMETRY')
  expect(files[0].content).toContain('unknown')
  compile(files.map(f => f.content).join('\n'))
})

it('offers safe empty types for tables without columns and key-only updates', () => {
  const [empty, keys] = generateTypeScript({ ...model, tables: [
    { ...model.tables[0], name: 'empty', columns: [] },
    { ...model.tables[0], columns: model.tables[0].columns.slice(0, 2) },
  ] })
  expect(empty.content).toContain('EmptyRow = Record<string, never>')
  expect(keys.content).toContain('UpdateOrders = Record<string, never>')
})
