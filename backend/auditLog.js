function createMemoryAuditLogStore() {
  const events = []

  return {
    async initialize() {},
    async record(event) {
      events.unshift(event)
    },
    async list(limit = 100) {
      return events.slice(0, limit)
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
    async list(limit = 100) {
      const result = await pool.query(
        `SELECT id, event_type, actor_username, target_username, metadata,
                ip_address, created_at
         FROM audit_events
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit],
      )
      return result.rows
    },
  }
}

module.exports = {
  createMemoryAuditLogStore,
  createPostgresAuditLogStore,
}
