import { generateOpenAPI } from '../../src/er-designer/openApiGenerator'
import { generateAPIs } from '../../src/er-designer/apiGenerator'
import { parseSQL } from '../../src/er-designer/sqlParser'

const { model } = parseSQL(`
  CREATE TABLE customers (id UUID PRIMARY KEY);
  CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id),
    label VARCHAR(30), active BOOLEAN NOT NULL DEFAULT true
  );
  CREATE TABLE lines (a INTEGER, b INTEGER, PRIMARY KEY (a,b));
  CREATE TABLE logs (message TEXT);
`)
const specs = generateOpenAPI(model).map(file => JSON.parse(file.content))

it('describes the session cookie and exact permissions for each operation', () => {
  const doc = specs[1]
  expect(doc.openapi).toBe('3.1.0')
  expect(doc.security).toEqual([{ session: [] }])
  expect(doc.components.securitySchemes.session).toEqual({ type: 'apiKey', in: 'cookie', name: 'from_the_top_session' })
  const collection = doc.paths['/api/orders']
  const item = doc.paths['/api/orders/{id}']
  expect(collection.get['x-permission']).toBe('orders:read')
  expect(collection.post['x-permission']).toBe('orders:create')
  expect(item.patch['x-permission']).toBe('orders:update')
  expect(item.delete['x-permission']).toBe('orders:delete')
  expect(item.delete.responses['204'].content).toBeUndefined()
  expect(collection.get.parameters.map((p: { name: string }) => p.name)).toEqual(['limit','offset','filter','value','sort','direction'])
  expect(doc.paths['/api/orders/by-customer/{id}'].get.parameters[0].schema.format).toBe('uuid')
})

it('documents nullable, generated and immutable fields', () => {
  const schemas = specs[1].components.schemas
  expect(schemas.CreateOrders.required).toEqual(['customer_id'])
  expect(schemas.CreateOrders.properties.label).toMatchObject({ type: ['string', 'null'], maxLength: 30 })
  expect(schemas.UpdateOrders.properties.id).toBeUndefined()
  expect(schemas.UpdateOrders.minProperties).toBe(1)
  expect(schemas.OrdersRow.required).toHaveLength(4)
  expect(schemas.UpdateOrders.additionalProperties).toBe(false)
})

it('matches generated composite routes and excludes unsupported operations', () => {
  const route = specs[2].paths['/api/lines/key/{key1}/{key2}']
  expect(route.get.parameters.map((p: { name: string }) => p.name)).toEqual(['key1','key2'])
  expect(route.patch).toBeUndefined()
  expect(Object.keys(specs[3].paths)).toEqual(['/api/logs'])
  const files = generateAPIs(model)
  for (const [i, spec] of specs.entries()) {
    for (const path of Object.keys(spec.paths)) {
      const expressPath = path.replace(/\{(\w+)\}/g, ':$1')
      for (const method of Object.keys(spec.paths[path])) {
        expect(files[i].content).toContain('router.' + method + '("' + expressPath + '"')
      }
    }
  }
})
