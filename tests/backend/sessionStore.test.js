const { createPostgresSessionStore } = require('../../backend/sessionStore')

it('keeps private fields out of the active session list and revokes by public reference', async () => {
  const data = {
    reference: 'public', username: 'tester', role: 'user', loggedInAt: 100,
    permissions: ['users:read'], authorizationVersion: 12,
  }
  const pool = { query: jest.fn()
    .mockResolvedValueOnce({ rows: [{ data, expires_at: new Date(5000), is_current: true }] })
    .mockResolvedValueOnce({ rows: [{ username: 'tester' }] })
    .mockResolvedValueOnce({ rows: [{ active: true }, { active: false }] }) }
  const store = createPostgresSessionStore(pool)
  expect(await store.list('private', 12)).toEqual([{
    reference: 'public', username: 'tester', role: 'user', loggedInAt: 100,
    expiresAt: 5000, current: true,
  }])
  expect(await store.revoke('public')).toBe('tester')
  expect(pool.query).toHaveBeenCalledWith(expect.stringContaining("data->>'reference' = $1"), ['public'])
  expect(await store.destroyByUsername('tester')).toBe(1)
})

it('renews only active records and never recreates revoked sessions', async () => {
  const pool = { query: jest.fn().mockResolvedValue({ rows: [] }) }
  const store = createPostgresSessionStore(pool)
  expect(await store.get('private', 5000, 12)).toBeNull()
  expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('expires_at > NOW() RETURNING'), ['private', 5000, '12'])
  await store.get('private')
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('SELECT data'), ['private'])
})
