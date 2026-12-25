function createMemoryAuditLogStore() {
  const events = []

  return {
    async initialize() {},
    async record(event) {
      events.unshift({
        id: events.length + 1,
        event_type: event.eventType,
        actor_username: event.actorUsername,
        target_username: event.targetUsername,
        metadata: event.metadata,
        ip_address: event.ipAddress,
        created_at: new Date().toISOString(),
      })
    },
    async list(limit = 100, { search = '', type, from, until } = {}) {
      return events.filter((event) =>
        (!type || event.event_type === type) &&
        (!from || event.created_at >= from) &&
        (!until || event.created_at < until) &&
        [event.event_type, event.actor_username, event.target_username, event.metadata.role]
          .some((field) => field?.toLowerCase().includes(search.toLowerCase())),
      ).slice(0, limit)
    },
  }
}

function createPostgresAuditLogStore(pool) {
  return {
    async initialize() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS audit_events (
          id BIGSERIAL PRIMARY KEY,
          event_type TEXT NOT NULL,
          actor_username TEXT,
          target_username TEXT,
          metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
          ip_address INET,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `)
      await pool.query(
        'CREATE INDEX IF NOT EXISTS audit_events_created_at_idx ON audit_events (created_at DESC)',
      )
    },
    async record({
      eventType,
      actorUsername = null,
      targetUsername = null,
      metadata = {},
      ipAddress = null,
      createdAt = new Date(),
    }) {
      await pool.query(
        `INSERT INTO audit_events
          (event_type, actor_username, target_username, metadata, ip_address, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
        [
          eventType,
          actorUsername,
          targetUsername,
          JSON.stringify(metadata),
          ipAddress,
          createdAt,
        ],
      )
    },
    async list(limit = 100, { search = '', type, from, until } = {}) {
      const result = await pool.query(
        `SELECT id, event_type, actor_username, target_username, metadata,
                ip_address, created_at
         FROM audit_events
         WHERE ($2::text IS NULL OR event_type = $2)
           AND ($3::timestamptz IS NULL OR created_at >= $3)
           AND ($4::timestamptz IS NULL OR created_at < $4)
           AND ($5 = '' OR strpos(lower(concat_ws(' ', event_type, actor_username,
             target_username, metadata->>'role')), lower($5)) > 0)
         ORDER BY created_at DESC, id DESC
         LIMIT $1`,
        [limit, type ?? null, from ?? null, until ?? null, search],
      )
      return result.rows
    },
  }
}

module.exports = {
  createMemoryAuditLogStore,
  createPostgresAuditLogStore,
}
