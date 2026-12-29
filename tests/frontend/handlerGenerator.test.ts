import { generateHandler } from '../../src/domain-designer/handlerGenerator'
import type { LinkedSpec, Model } from '../../src/domain-designer/types'

const model: Model = { kind: 'command', name: 'Buy', id: 'buy', parentId: 'a', description: '', createdAt: '', updatedAt: '' }
const spec: LinkedSpec = { model, name: 'Buy', folder: 'commands', fields: [], dependencies: [] }

it('uses the declared output and resolves a collision with an existing handler name', () => {
  const file = generateHandler({ ...spec,
    fields: [{ ...model, kind: 'parameter', direction: 'Output', dataType: 'Integer' }],
    dependencies: [{ ...spec, name: 'Charge', folder: 'behaviors', model: { ...model, kind: 'behavior' } }],
  }, new Set(['buyhandler']))
  expect(file.path).toBe('application/command-handlers/BuyHandler2.ts')
  expect(file.content).toContain("import type { Buy, Buy$Result } from '../../domain/commands/Buy.js'")
  expect(file.content).toContain('runCharge: Charge')
  expect(file.content).toContain('handle(command: Buy): Buy$Result')
})

it('consumes the complete event payload without returning it', () => {
  const file = generateHandler({ ...spec, model: { ...model, kind: 'event' }, name: 'Paid', folder: 'events',
    fields: [{ ...model, kind: 'parameter', direction: 'Output', dataType: 'Boolean' }],
  }, new Set())
  expect(file.path).toBe('application/event-handlers/PaidHandler.ts')
  expect(file.content).toContain('handle(event: Paid): void')
  expect(file.content).not.toContain('$Result')
})
