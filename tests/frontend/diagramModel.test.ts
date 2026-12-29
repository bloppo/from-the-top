/** @jest-environment node */
import { diagramModel, canLink } from '../../src/domain-designer/diagramModel'
import { arrange } from '../../src/domain-designer/diagramLayout'
import type { Kind, Model } from '../../src/domain-designer/types'

function make(kind: Kind, id: string, parentId = '', links: string[] = []): Model {
  return { kind, id, parentId, name: id, description: '', createdAt: '', updatedAt: '', links }
}
const c = make('context', 'c', 'd', ['second'])
const second = make('context', 'second', 'd2')
const other = make('context', 'other', 'external')
const action = make('command', 'move', 'a', ['apply'])
const behavior = make('behavior', 'apply', 'a')
const models = [make('project', 'p'), make('domain', 'd', 'p'), make('domain', 'd2', 'p'), c, second,
  make('project', 'external'), other, make('aggregate', 'a', 'c'), action, behavior,
  make('entity', 'piece', 'a'), make('valueObject', 'pos', 'c'),
  { ...make('attribute', 'square', 'piece'), typeId: 'pos' }]

it('separates structure, behavior and context dependencies', () => {
  const domain = diagramModel(models, 'p', 'domain')
  expect(domain.edges.map(e => e.label)).toContain('square')
  expect(domain.items).not.toContain(action)
  const flow = diagramModel(models, 'p', 'flow')
  expect(flow.edges.map(e => e.label)).toContain('Invokes')
  const contexts = diagramModel(models, 'p', 'contexts')
  expect(contexts.items).toEqual([c, second])
  expect(contexts.edges[0].label).toBe('Depends on')
  expect(new Set(Object.values(arrange(domain)).map(p => [p.x, p.y].join(','))).size).toBe(domain.items.length)
})

it('disallows duplicate, self, cross-scope and invalid links', () => {
  expect(canLink(models, c, c)).toBe(false)
  expect(canLink(models, c, second)).toBe(false)
  expect(canLink(models, second, c)).toBe(true)
  expect(canLink(models, second, other)).toBe(false)
  expect(canLink(models, action, behavior)).toBe(false)
  expect(canLink(models, behavior, action)).toBe(false)
  expect(canLink(models, action, make('behavior', 'b', 'elsewhere'))).toBe(false)
})
