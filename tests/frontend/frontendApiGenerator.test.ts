import { frontendApi } from '../../src/domain-designer/frontendApiGenerator'

it('uses relative API routes and handles protected and unfinished endpoints', () => {
  const { content } = frontendApi()
  expect(content).toContain("credentials: 'same-origin'")
  expect(content).toContain('encodeURIComponent(id)')
  expect(content).toContain('response.status === 204')
  for (const code of [401, 403, 409, 501]) expect(content).toContain(String(code))
  expect(content).not.toContain('NEO4J_PASSWORD')
})
