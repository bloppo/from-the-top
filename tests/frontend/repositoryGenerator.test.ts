import { repositories } from '../../src/domain-designer/repositoryGenerator'

it('generates parameterized snapshot queries with identifier protection', () => {
  const files = repositories([{ kind: 'root', name: 'Match', label: 'App_Game_Match', route: '/api/matches',
    fields: [{ name: 'matchId', type: 'UUID', identifier: true, unique: true, required: true }] }])
  const code = files.find(f => f.path.endsWith('/MatchRepository.ts'))!.content
  expect(code).toContain('WHERE n.key_matchId = $props.key_matchId')
  expect(code).toContain('CREATE (n:App_Game_Match {id: $id}) SET n += $props')
  expect(code).not.toContain('DETACH')
  const db = files.find(f => f.path.endsWith('connection.ts'))!.content
  expect(db).toContain('executeWrite')
  expect(db).toContain('await s.close()')
  expect(db).not.toContain('CREATE CONSTRAINT')
})
