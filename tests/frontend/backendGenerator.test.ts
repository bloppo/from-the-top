import { fullProject, generateBackend, resolveOptions, resourcesFor } from '../../src/domain-designer/backendGenerator'
import type { ClassSpec } from '../../src/domain-designer/types'

const root: ClassSpec = {
  name: 'Match', folder: 'aggregates', fields: [],
  model: { name: 'Match', kind: 'entity', id: 'm', rootFor: 'a', parentId: 'a', description: '', createdAt: '', updatedAt: '' },
}
const classes = new Map([['m', root]])

it('keeps model text out of paths and Cypher and resolves colliding route names', () => {
  const specs = new Map(classes)
  specs.set('x', { ...root, name: 'Box', model: { ...root.model, name: '../ malicious' } })
  specs.set('y', { ...root, name: 'Boxe' })
  const resources = resourcesFor('Game', specs)
  expect(resources.map(r => r.route)).toEqual(['/api/matches', '/api/boxes', '/api/boxes-2'])
  expect(resources[1].label).toBe('App_Game_Box')
})

it('includes prerequisites without embedding credentials or starting servers in tests', () => {
  const options = resolveOptions({ ...fullProject, api: false, repositories: false, configuration: false, migrations: false })
  expect(options).toEqual(fullProject)
  const { files } = generateBackend('Game', classes, options)
  const source = (path: string) => files.find(f => f.path === path)!.content
  expect(source('.env.example')).toContain('NEO4J_PASSWORD=\n')
  expect(source('.gitignore')).toContain('.env')
  expect(source('tests/api.test.ts')).toContain('mockDatabase()')
  expect(source('tests/api.test.ts')).not.toContain('.listen(')
  expect(JSON.parse(source('package.json')).scripts.start).not.toContain('migrate')
})

it('requires the API for the React frontend even without generated backend tests', () => {
  const options = resolveOptions({ ...fullProject, frontend: false, tailwind: false, api: false, tests: false })
  expect(options.frontend).toBe(true)
  expect(options.api).toBe(true)
  expect(options.tests).toBe(false)
})
