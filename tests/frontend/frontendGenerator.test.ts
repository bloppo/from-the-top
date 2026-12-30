import { fullProject } from '../../src/domain-designer/backendGenerator'
import { generateFrontend } from '../../src/domain-designer/frontendGenerator'
import type { Resource } from '../../src/domain-designer/types'

const resource: Resource = { kind: 'root', name: 'Match', label: 'App_Game_Match', route: '/api/matches', fields: [] }

it('generates a standalone frontend with a proxy and no injected markup', () => {
  const files = generateFrontend('</title><script>alert(0)</script>', [resource], fullProject)
  const read = (path: string) => files.find(f => f.path === 'frontend/' + path)!.content
  expect(read('index.html')).not.toContain('alert(0)')
  expect(read('src/model.ts')).toContain('"title": "Matches"')
  expect(read('vite.config.ts')).toContain('http://127.0.0.1:3000')
  expect(read('src/index.css')).toContain('@import "tailwindcss"')
  expect(read('tests/app.test.tsx')).toContain('vi.stubGlobal')
  expect(new Set(files.map(f => f.path)).size).toBe(files.length)
})

it('omits optional dependencies and test files when deselected', () => {
  const files = generateFrontend('Game', [], { ...fullProject, tailwind: false, frontendTests: false })
  const pkg = JSON.parse(files.find(f => f.path === 'frontend/package.json')!.content)
  expect(pkg.devDependencies).not.toHaveProperty('vitest')
  expect(pkg.devDependencies).not.toHaveProperty('tailwindcss')
  expect(files.some(f => f.path.includes('tests/'))).toBe(false)
  expect(files.find(f => f.path.endsWith('index.css'))!.content).toContain('.fields')
})
