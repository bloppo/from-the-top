const {
  createPostgresAuditLogStore,
} = require('../../backend/auditLog')

describe('PostgreSQL audit log store', () => {
  it('initializes, records, and lists audit events without passwords', async () => {
    const pool = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 1,
              event_type: 'login_succeeded',
              actor_username: 'demo',
              target_username: 'demo',
              metadata: {},
              created_at: new Date(),
            },
          ],
        }),
    }
    const store = createPostgresAuditLogStore(pool)

    await store.initialize()
    await store.record({
      eventType: 'login_succeeded',
      actorUsername: 'demo',
      targetUsername: 'demo',
      metadata: {},
    })
    const events = await store.list(10)

    expect(events).toHaveLength(1)
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO audit_events'),
      expect.arrayContaining(['login_succeeded', 'demo', 'demo']),
    )
    expect(pool.query.mock.calls[2][1]).not.toContain('password')
  })
})
