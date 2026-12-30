import { fullProject } from '../../src/domain-designer/backendGenerator'
import { generateProject } from '../../src/domain-designer/codeGenerator'
import type { Kind, Model } from '../../src/domain-designer/types'

function make(kind: Kind, id: string, parentId = '', extra: Partial<Model> = {}): Model {
  return { kind, id, parentId, name: id, description: 'Defined', createdAt: '', updatedAt: '', ...extra }
}
const project = make('project', 'Checkers')
const base = [project, make('domain', 'Play', 'Checkers'), make('context', 'Game', 'Play'),
  make('aggregate', 'Match', 'Game'), make('entity', 'Root', 'Match', { rootFor: 'Match' })]
const field = (id: string, extra: Partial<Model>) => make('attribute', id, 'Root', extra)

it('generates the root once with safe defaults, imports and immutable value objects', () => {
  const result = generateProject(project, [...base,
    field('matchId', { dataType: 'UUID', identifier: true }),
    field('side', { dataType: 'Enum', enumValues: ['red', 'black'], defaultValue: 'red' }),
    field('active', { dataType: 'Boolean', defaultValue: 'false' }),
    field('position', { dataType: 'Custom', typeId: 'Position' }),
    make('valueObject', 'Position', 'Game'), make('attribute', 'row', 'Position', { dataType: 'Integer', required: true }),
    make('project', 'Other'), make('valueObject', 'Hidden', 'Other')])
  expect(result.files.map(f => f.path)).toEqual(['domain/aggregates/Root.ts', 'domain/value-objects/Position.ts', 'tsconfig.json', 'README.md'])
  const code = result.files[0].content
  expect(code).toContain('readonly matchId: string')
  expect(code).toContain('side: "red" | "black"')
  expect(code).toContain('input.active ?? false')
  expect(code).toContain("import type { Position } from '../value-objects/Position.js'")
  expect(code).toContain('position?: Position')
  expect(result.files[1].content).toContain('readonly row: number')
  expect(result.files[1].content).toContain('Object.freeze(this)')
})

it('handles unsafe names, collisions and literal values without inserting executable code', () => {
  const raw = '"\n}; throw new Error(); //'
  const result = generateProject(project, [...base,
    make('valueObject', 'x', 'Game', { name: '../Root' }),
    make('valueObject', 'y', 'Game', { name: 'CON' }),
    field('constructor', { dataType: 'String', defaultValue: raw }),
    field('big count', { dataType: 'Decimal', defaultValue: '01.2' }),
    field('big-count', { dataType: 'DateTime' })])
  expect(result.report.counts.Error).toBe(0)
  expect(result.files.map(f => f.path).join()).not.toMatch(/\.\.|\/CON\.ts/)
  const code = result.files[0].content
  expect(code).toContain('fieldConstructor')
  expect(code).toContain(JSON.stringify(raw))
  expect(code).toContain('Number("01.2")')
  expect(code).toContain('bigCount2')
})

it('permits warnings, blocks errors and returns no files for empty projects', () => {
  expect(generateProject(project, base).files.length).toBe(3)
  expect(generateProject(project, [...base, field('bad', { dataType: 'Custom', typeId: 'missing' })]).files).toEqual([])
  expect(generateProject(project, [project]).files).toEqual([])
})

it('preserves entity names, generates frozen event payloads and includes application files in compilation', () => {
  const event = make('event', 'paid', 'Match', { name: 'Root!' })
  const { files } = generateProject(project, [...base, event,
    make('parameter', 'price', 'paid', { direction: 'Output', dataType: 'Decimal', required: true })])
  const file = (path: string) => files.find(f => f.path === path)!.content
  expect(file('domain/aggregates/Root.ts')).toContain('class Root')
  expect(file('domain/events/Root2.ts')).toContain('readonly price: number')
  expect(file('domain/events/Root2.ts')).toContain('Object.freeze(this)')
  expect(file('application/event-handlers/Root2Handler.ts')).toContain('event: Root2')
  expect(JSON.parse(file('tsconfig.json')).include).toContain('application/**/*.ts')
})

it('respects the behavior option and blocks all backend files on validation errors', () => {
  const models = [...base, field('matchId', { identifier: true, dataType: 'UUID' }), make('command', 'StartMatch', 'Match')]

  const result = generateProject(project, models, { ...fullProject, behaviors: false })
  expect(result.files.find(f => f.path === 'app.ts')?.content).not.toContain('/api/commands/')
  expect(result.files.map(f => f.path)).toContain('infrastructure/repositories/RootRepository.ts')
  expect(result.files.some(f => f.path.includes('StartMatch'))).toBe(false)
  expect(generateProject(project, [...models, field('missing', {})], fullProject).files).toEqual([])
})

it('shares route names between the API and React frontend while keeping backend compilation isolated', () => {
  const { files } = generateProject(project, [...base, make('command', 'MovePiece', 'Match')], fullProject)
  const source = (path: string) => files.find(f => f.path === path)!.content
  for (const path of ['app.ts', 'frontend/src/model.ts']) expect(source(path)).toContain('/api/commands/move-piece')
  expect(JSON.parse(source('tsconfig.json')).exclude).toContain('frontend')
  expect(source('frontend/src/model.ts')).not.toContain('NEO4J')
})
