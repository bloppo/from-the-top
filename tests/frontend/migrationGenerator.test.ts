import { migrations } from '../../src/domain-designer/migrationGenerator'

it('creates versioned idempotent constraints and checks previously applied migrations', () => {
  const [schema, runner] = migrations([{ kind: 'root', name: 'Order', label: 'App_Shop_Order', route: '/api/orders',
    fields: ['sku', 'description'].map(name => ({ name, type: 'String', required: true, identifier: false, unique: name === 'sku' })) }])
  expect(schema.path).toBe('neo4j/migrations/V001__Create_schema.cypher')
  expect(schema.content).toContain('IF NOT EXISTS FOR (n:App_Shop_Order) REQUIRE n.id IS UNIQUE')
  expect(schema.content).toContain('REQUIRE n.key_sku IS UNIQUE')
  expect(schema.content).not.toContain('description')
  expect(runner.content).toContain('Changed migration')
  expect(runner.content).toContain('m.checksum')
})
