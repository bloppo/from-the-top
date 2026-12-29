import { documentationModel } from '../../src/domain-designer/documentationModel'
import type { Kind, Model } from '../../src/domain-designer/types'

function make(kind: Kind, id: string, parentId = '', links: string[] = []): Model {
  return { kind, id, parentId, name: id, description: '', createdAt: '', updatedAt: '', links }
}

it('derives effects, producers, roots and types only within the selected project', () => {
  const project = make('project', 'Checkers')
  const doc = documentationModel(project, [project, make('project', 'private'), make('domain', 'hidden', 'private'),
    make('domain', 'play', project.id), make('context', 'game', 'play'), make('aggregate', 'match', 'game'),
    { ...make('entity', 'root', 'match'), rootFor: 'match' }, make('command', 'jump', 'match', ['apply']),
    make('behavior', 'apply', 'match', ['legal', 'moved']), make('rule', 'legal', 'match'),
    make('event', 'moved', 'match'), make('valueObject', 'Move', 'game'),
    { ...make('parameter', 'step', 'jump'), dataType: 'Custom', typeId: 'Move', direction: 'Input' },
  ])
  expect(JSON.stringify(doc)).not.toContain('hidden')
  const first = (kind: Kind) => doc.groups.find(g => g.kind === kind)!.entries[0]
  expect(first('command').refs.map(r => r.name)).toEqual(expect.arrayContaining(['apply', 'legal', 'moved']))
  expect(first('command').fields[0]).toMatchObject({ type: 'Move', target: 'Move' })
  expect(first('event').refs).toContainEqual({ label: 'Produced by', id: 'apply', name: 'apply' })
  expect(first('aggregate').refs.map(r => r.label)).toContain('Aggregate root')
  expect(doc.glossary.map(t => t.name)).not.toContain('step')
})
