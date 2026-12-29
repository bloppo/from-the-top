import { validateProject } from '../../src/domain-designer/validationEngine'
import type { Model, Kind } from '../../src/domain-designer/types'

function make(kind: Kind, id: string, parentId = '', extra: Partial<Model> = {}): Model {
  return { kind, id, parentId, name: id, description: 'Defined', createdAt: '', updatedAt: '', ...extra }
}
const project = make('project', 'Shop')
const base = [project, make('domain', 'Sales', 'Shop'), make('context', 'Orders', 'Sales'), make('aggregate', 'Cart', 'Orders')]
const root = make('entity', 'Basket', 'Cart', { rootFor: 'Cart' })
const id = make('attribute', 'basketId', 'Basket', { dataType: 'UUID', identifier: true, required: true, unique: true })
const check = (...items: Model[]) => validateProject(project, [...base, ...items])

it('isolates the project and counts each affected record once', () => {
  expect(check(root, id, make('project', 'Other'), make('domain', 'External', 'Other', { description: '' })))
    .toMatchObject({ total: 6, healthy: 6, findings: [] })
  const report = check(root, id, make('command', 'add item', 'Cart', { links: ['missing'], description: '' }))
  expect(report).toMatchObject({ healthy: 6, total: 7, counts: { Error: 1, Warning: 1, Suggestion: 2 } })
  expect(report.findings[0].path).toBe('Shop / Sales / Orders / Cart / add item')
})

it('distinguishes empty aggregates, missing roots, multiple roots and missing identifiers', () => {
  expect(check().counts).toMatchObject({ Error: 0, Warning: 1 })
  expect(check({ ...root, rootFor: undefined }).counts).toMatchObject({ Error: 1, Warning: 1 })
  expect(check(root, id, { ...root, id: 'Second' }).counts.Error).toBe(1)
})

it('checks identity, parameter direction, enums, defaults and custom type scope', () => {
  const report = check(root, id, make('valueObject', 'Money', 'Orders'),
    make('attribute', 'value', 'Money', { identifier: true, dataType: 'Decimal', defaultValue: 'abc' }),
    make('attribute', 'side', 'Money', { dataType: 'Enum', enumValues: ['red', 'red'], defaultValue: 'black' }),
    make('attribute', 'date', 'Money', { dataType: 'Date', defaultValue: '2026-02-29' }),
    make('context', 'Other', 'Sales'), make('valueObject', 'External', 'Other'),
    make('attribute', 'extra', 'Money', { dataType: 'Custom', typeId: 'External' }),
    make('attribute', 'cost', 'Basket', { dataType: 'Custom', typeId: 'Money' }),
    make('command', 'Buy', 'Cart'), make('parameter', 'input', 'Buy'))
  expect(report.counts.Error).toBe(8)
  expect(report.findings.some(f => f.model.name === 'cost')).toBe(false)
})

it('counts only permitted relationships when checking behavior, events and rules', () => {
  const rule = make('rule', 'CheckStock', 'Cart')
  const event = make('event', 'Sold', 'Cart')
  const command = make('command', 'Buy', 'Cart', { links: ['Sell'] })
  const behavior = make('behavior', 'Sell', 'Cart', { links: ['CheckStock', 'Sold', 'Basket'] })
  expect(check(root, id, rule, event, command, behavior).findings).toEqual([])
  const invalid = check(root, id, rule, event, command, { ...behavior, parentId: 'Other' }, make('aggregate', 'Other', 'Orders'))
  expect(invalid.counts).toMatchObject({ Error: 4, Warning: 5 })
})

it('reports every participant in a context cycle and excludes upstream contexts', () => {
  const report = check(root, id, make('context', 'A', 'Sales', { links: ['B'] }),
    make('context', 'B', 'Sales', { links: ['C'] }), make('context', 'C', 'Sales', { links: ['B'] }))
  expect(report.findings.map(f => f.model.id)).toEqual(['B', 'C'])
})
