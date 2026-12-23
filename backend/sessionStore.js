const crypto = require('node:crypto')

function createMemorySessionStore() {
  const sessions = new Map()

  return {
    async initialize() {},
    async create(data, expiresAt) {
      const id = crypto.randomBytes(32).toString('hex')
      sessions.set(id, { data, expiresAt })
      return id
    },
    async get(id) {
      const session = sessions.get(id)
      if (!session) {
        return null
      }

      if (session.expiresAt <= Date.now()) {
        sessions.delete(id)
        return null
      }

      return session
    },
    async touch(id, data, expiresAt) {
      if (sessions.has(id)) {
        sessions.set(id, { data, expiresAt })
      }
    },
    async destroy(id) {
      sessions.delete(id)
    },
    async destroyByUsername(username) {
      for (const [id, session] of sessions.entries()) {
        if (session.data.username === username) {
          sessions.delete(id)
        }
      }
    },
    async destroyByRole(role) {
      for (const [id, session] of sessions.entries()) {
        if (session.data.role === role) {
          sessions.delete(id)
        }
      }
    },
    async close() {},
  }
}

function createPostgresSessionStore(pool, sessionTtlMs) {
  return {
    async initialize() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS app_sessions (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL
        )
      `)
      await pool.query(
        'CREATE INDEX IF NOT EXISTS app_sessions_expires_at_idx ON app_sessions (expires_at)',
      )
    },
    async create(data, expiresAt) {
      const id = crypto.randomBytes(32).toString('hex')
      await pool.query(
        'INSERT INTO app_sessions (id, data, expires_at) VALUES ($1, $2::jsonb, to_timestamp($3 / 1000.0))',
        [id, JSON.stringify(data), expiresAt],
      )
      return id
    },
    async get(id) {
      const result = await pool.query(
        'SELECT data, expires_at FROM app_sessions WHERE id = $1 AND expires_at > NOW()',
        [id],
      )
      const row = result.rows[0]
      if (!row) {
        await this.destroy(id)
        return null
      }

      return {
        data: row.data,
        expiresAt: new Date(row.expires_at).getTime(),
      }
    },
    async touch(id, data, expiresAt) {
      await pool.query(
        'UPDATE app_sessions SET data = $2::jsonb, expires_at = to_timestamp($3 / 1000.0) WHERE id = $1',
        [id, JSON.stringify(data), expiresAt],
      )
    },
    async destroy(id) {
      await pool.query('DELETE FROM app_sessions WHERE id = $1', [id])
    },
    async destroyByUsername(username) {
      await pool.query(
        "DELETE FROM app_sessions WHERE data->>'username' = $1",
        [username],
      )
    },
    async destroyByRole(role) {
      await pool.query("DELETE FROM app_sessions WHERE data->>'role' = $1", [
        role,
      ])
    },
    async close() {
      await pool.end()
    },
    sessionTtlMs,
  }
}

module.exports = {
  createMemorySessionStore,
  createPostgresSessionStore,
}
