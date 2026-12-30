import { apiFiles } from '../../src/domain-designer/apiGenerator'
import type { Resource } from '../../src/domain-designer/types'

const root: Resource = { name: 'Match', label: 'App_Game_Match', route: '/api/matches', kind: 'root', fields: [] }
const files = apiFiles([root, { ...root, name: 'MovePiece', route: '/api/commands/move-piece', kind: 'command' }])
const source = (name: string) => files.find(f => f.path === name)!.content

it('separates startup and requires authorization for CRUD and command routes', () => {
  const app = source('app.ts')
  expect(app).not.toContain('.listen(')
  expect(app).toContain("app.use('/api/matches'")
  expect(app).toContain("protect(check, 'MovePiece:execute')")
  expect(app).toContain('status(501)')
  expect(source('api/middleware/authorize.ts')).toContain("async () => 'anonymous'")
  const routes = source('api/routes/resource.ts')
  for (const action of ['create', 'read', 'update', 'delete']) expect(routes).toContain("permit('" + action + "')")
  expect(routes).toContain("typeof req.params.id !== 'string'")
  expect(source('server.ts')).toContain('.listen(')
})
