import { generateOperation } from '../../src/domain-designer/behaviorGenerator'
import type { ClassSpec, Kind, Model } from '../../src/domain-designer/types'

function spec(kind: Kind, name: string, folder: string): ClassSpec {
  const model = { kind, name, id: name, parentId: 'A', description: 'Check "stock"\nfirst', createdAt: '', updatedAt: '' }
  return { model, name, folder, fields: [] }
}
const rule = spec('rule', 'InStock', 'rules')
const order = spec('entity', 'Order', 'aggregates')
const event = spec('event', 'Placed', 'events')
const operation = spec('behavior', 'Place', 'behaviors')
const input: Model = { ...operation.model, kind: 'parameter', name: 'order', dataType: 'Custom', typeId: 'Order', direction: 'Input', required: true }

it('generates separate input and result types and binds modeled dependencies', () => {
  const fields: Model[] = [input, { ...input, name: 'accepted', direction: 'Output', dataType: 'Boolean', defaultValue: 'false' }]
  const { content } = generateOperation({ ...operation, fields, dependencies: [order, rule, event] }, new Map([['Order', order]]))
  expect(content).toContain('execute(input: Place$Input, entityOrder: Order): Place$Result')
  expect(content).toContain('readonly order: Order')
  expect(content).toContain('input.accepted ?? false')
  expect(content).toContain('ruleInStock: InStock$Rule')
  expect(content).toContain('emit: (event: Placed) => void')
  expect(content.match(/import type \{ Order \}/g)).toHaveLength(1)
})

it('keeps rule text as data and leaves the unspecified predicate unimplemented', () => {
  const { content } = generateOperation({ ...rule, dependencies: [] }, new Map())
  expect(content).toContain('implements InStock$Rule')
  expect(content).toContain(JSON.stringify(rule.model.description))
  expect(content).toContain('throw new globalThis.Error')
})
