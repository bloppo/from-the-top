import { generateMigration } from '../../src/er-designer/migrationGenerator'
import { compareSchemas } from '../../src/er-designer/schemaDiff'
import { parseSQL } from '../../src/er-designer/sqlParser'

it('matches by names regardless of table order, identifiers and positions', () => {
  const base = parseSQL('CREATE TABLE a(id INT PRIMARY KEY); CREATE TABLE b(x INT REFERENCES a(id));')
  const target = parseSQL('CREATE TABLE b(x INTEGER REFERENCES a(id)); CREATE TABLE a(id INTEGER PRIMARY KEY);').model
  target.tables[0].x = 700
  expect(compareSchemas(base, target).changes).toEqual([])
})

it('reports changes to types, nullability, keys, defaults and relationships', () => {
  const base = parseSQL('CREATE TABLE a(id INT PRIMARY KEY); CREATE TABLE b(x INT, y INTEGER DEFAULT 1);')
  const target = parseSQL('CREATE TABLE a(id INT PRIMARY KEY); CREATE TABLE b(x INT UNIQUE REFERENCES a(id), y BIGINT NOT NULL DEFAULT 2);')
  const diff = compareSchemas(base, target.model)
  expect(diff.errors).toEqual([])
  const details = diff.changes.map(c => c.detail).join(' ')
  for (const text of ['1:1', 'UNIQUE', 'BIGINT', 'NOT NULL', 'Default 1 → 2']) expect(details).toContain(text)
})

it('flags possible renames and never guesses a column drop', () => {
  const base = parseSQL('CREATE TABLE t(a TEXT);')
  const { changes, warnings } = compareSchemas(base, parseSQL('CREATE TABLE t(b TEXT);').model)
  expect(warnings.join()).toMatch(/Possible column rename/)
  expect(changes.find(c => c.kind === 'Removed')?.operation).toBeUndefined()
})

it('cannot infer defaults from live catalog flags', () => {
  const base = parseSQL('CREATE TABLE t(a INT);')
  base.source![0].columns[0].hasDefault = true
  const diff = compareSchemas(base, parseSQL('CREATE TABLE t(a INT DEFAULT 2);').model)
  expect(diff.changes[0].operation).toBeUndefined()
  expect(diff.changes[0].detail).toContain('unavailable')
})

function compare(before: string, after: string) {
  return compareSchemas(parseSQL(before), parseSQL(after).model)
}

it('orders new tables before cyclic relationships and quotes identifiers', () => {
  const diff = compare('CREATE TABLE t(id INT PRIMARY KEY);', `
    CREATE TABLE t(id INT PRIMARY KEY);
    CREATE TABLE a(id INT PRIMARY KEY, x INTEGER REFERENCES b(id));
    CREATE TABLE b(id INT PRIMARY KEY, y INTEGER REFERENCES a(id));`)
  const sql = generateMigration({ ...diff, schema: 'My"Schema' })
  expect(sql).toContain('CREATE TABLE "My""Schema"."a"')
  expect(sql.match(/ADD FOREIGN KEY/g)).toHaveLength(2)
  expect(sql.indexOf('ALTER TABLE')).toBeGreaterThan(sql.lastIndexOf('CREATE TABLE'))
  expect(sql).toContain('COMMIT;')
})

it('excludes risky operations by default and only includes explicitly selected ones', () => {
  const diff = compare('CREATE TABLE t(id INT PRIMARY KEY, obsolete TEXT, v TEXT);',
    'CREATE TABLE t(id INT PRIMARY KEY, v VARCHAR(10));')
  expect(generateMigration(diff)).toBe('')
  const sql = generateMigration(diff, new Set([0]))
  expect(sql).toContain('DROP COLUMN "obsolete"')
  expect(sql).not.toContain(' TYPE ')
  expect(sql).toContain('Partial migration')
})

it('omits a dependent foreign key when the required column is skipped', () => {
  const diff = compare('CREATE TABLE a(id INTEGER PRIMARY KEY);',
    'CREATE TABLE a(id INTEGER PRIMARY KEY, b_id INTEGER NOT NULL REFERENCES b(id)); CREATE TABLE b(id INTEGER PRIMARY KEY);')
  const foreign = diff.changes.findIndex(change => change.operation?.action === 'foreign')
  expect(generateMigration(diff, new Set([foreign]))).not.toContain('ADD FOREIGN KEY')
  const all = generateMigration(diff, new Set(diff.changes.map((_, i) => i)))
  expect(all).toContain('ADD COLUMN "b_id"')
  expect(all).toContain('ADD FOREIGN KEY')
})

it('uses known constraint names only', () => {
  const diff = compare('CREATE TABLE t(id INT PRIMARY KEY, x INT CONSTRAINT "Custom" UNIQUE);',
    'CREATE TABLE t(id INT PRIMARY KEY, x INT);')
  expect(generateMigration(diff)).toBe('')
  expect(generateMigration(diff, new Set([0]))).toContain('DROP CONSTRAINT "Custom"')
  const anonymous = compare('CREATE TABLE t(x INT UNIQUE);', 'CREATE TABLE t(x INT);')
  expect(generateMigration(anonymous, new Set([0]))).toBe('')
})

it('preserves escaped literals and blocks invalid types', () => {
  const diff = compare('CREATE TABLE t(id INT);', "CREATE TABLE t(id INT, x TEXT DEFAULT 'O''Brien');")
  expect(generateMigration(diff)).toContain("ADD COLUMN \"x\" TEXT DEFAULT E'O''Brien'")
  expect(generateMigration(compare('CREATE TABLE t(id INT);', 'CREATE TABLE t(id INT, x JSONB);'))).toBe('')
})
