import { parseSQL, fromMetadata } from '../../src/er-designer/sqlParser'
import { generateSQL } from '../../src/er-designer/sqlGenerator'

it('round trips quoted keys, literals and foreign keys through SQL export', () => {
  const result = parseSQL(`
    CREATE TABLE "Order" (id UUID PRIMARY KEY, customer_id UUID UNIQUE, amount DECIMAL(9,2) DEFAULT 1.25);
    CREATE TABLE customers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), label TEXT DEFAULT 'A; B');
    ALTER TABLE ONLY "Order" ADD CONSTRAINT owner FOREIGN KEY (customer_id) REFERENCES customers(id);`)
  expect(result.errors).toEqual([])
  expect(result.model.relationships[0].cardinality).toBe('1:1')
  const second = parseSQL(generateSQL(result.model).sql)
  expect(second.errors).toEqual([])
  expect(second.model.tables).toEqual(result.model.tables)
  expect(second.model.relationships).toEqual(result.model.relationships)
})

it('resolves inline references, composite primary keys and ALTER additions', () => {
  const result = parseSQL(`
    CREATE TABLE a (id INT PRIMARY KEY);
    CREATE TABLE b (a_id INTEGER REFERENCES a(id), seq INTEGER, PRIMARY KEY(a_id, seq));
    ALTER TABLE b ADD COLUMN value VARCHAR(32) NOT NULL;
    DROP TABLE a;`)
  expect(result.errors).toEqual([])
  expect(result.model.relationships[0].cardinality).toBe('1:N')
  expect(result.model.tables[1].columns[2]).toMatchObject({ dataType: 'VARCHAR(32)', nullable: false })
  expect(result.warnings.join()).toMatch(/DROP TABLE/)
})

it('flags invalid or unsupported input', () => {
  expect(() => parseSQL('CREATE TABLE broken (')).toThrow(/Cannot parse/)
  expect(parseSQL('CREATE TABLE t (a INT, a TEXT)').errors.join()).toMatch(/Duplicate/)
  expect(parseSQL('CREATE TABLE t (a INT REFERENCES absent(id))').warnings.join()).toMatch(/absent/)
})

it('preserves catalog metadata and warns about defaults and omitted references', () => {
  const result = fromMetadata([{ name: 'items', schema: 'shop',
    columns: [{ name: 'id', dataType: 'character varying(20)', nullable: false, hasDefault: true }],
    constraints: [{ kind: 'p', columns: ['id'] }, { kind: 'f', columns: ['id'], target: 'external', schema: 'other' }],
  }])
  expect(result.model.tables[0].columns[0]).toMatchObject({ dataType: 'VARCHAR(20)', primary: true })
  expect(result.warnings).toHaveLength(2)
})
