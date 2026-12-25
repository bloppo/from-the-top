const crypto = require('node:crypto')

function sessionSummary(data, expiresAt, current) {
  const { reference, username, role, loggedInAt } = data
  return { reference, username, role, loggedInAt, expiresAt, current }
}

function createMemorySessionStore() {
  const sessions = new Map()

  function removeMatching(matches) {
    let count = 0
    for (const [id, session] of sessions) {
      if (matches(session.data)) {
        sessions.delete(id)
        if (session.expiresAt > Date.now()) count++
      }
    }
    return count
  }

  return {
    async initialize() {},
    async create(data, expiresAt) {
      const id = crypto.randomBytes(32).toString('hex')
      sessions.set(id, { data, expiresAt })
      return id
    },
    async get(id, renewUntil, version) {
      const session = sessions.get(id)
      if (!session || session.expiresAt <= Date.now()) {
        sessions.delete(id)
        return null
      }
      if (version !== undefined && session.data.authorizationVersion !== version) return null
      if (renewUntil) session.expiresAt = Math.max(session.expiresAt, renewUntil)
      return session
    },
    async list(currentId, version) {
      const rows = []
      for (const [id, { data, expiresAt }] of sessions) {
        if (expiresAt <= Date.now()) sessions.delete(id)
        else if (data.authorizationVersion === version) {
          rows.push(sessionSummary(data, expiresAt, id === currentId))
        }
      }
      return rows.sort((a, b) => b.loggedInAt - a.loggedInAt)
    },
    async revoke(reference) {
      for (const [id, { data, expiresAt }] of sessions) {
        if (data.reference === reference && expiresAt > Date.now()) {
          sessions.delete(id)
          return data.username
        }
      }
      return null
    },
    async destroy(id) {
      const session = sessions.get(id)
      sessions.delete(id)
      return session?.data.username
    },
    async destroyByUsername(username) {
      return removeMatching((data) => data.username === username)
    },
    async destroyByRole(role) {
      return removeMatching((data) => data.role === role)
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
    async get(id, renewUntil, version) {
      const result = renewUntil
        ? await pool.query(
          `UPDATE app_sessions SET expires_at = GREATEST(expires_at, to_timestamp($2 / 1000.0))
           WHERE id = $1 AND data->>'authorizationVersion' = $3 AND expires_at > NOW() RETURNING data, expires_at`,
          [id, renewUntil, String(version)],
        )
        : await pool.query(
          'SELECT data, expires_at FROM app_sessions WHERE id = $1 AND expires_at > NOW()',
          [id],
        )
      const row = result.rows[0]
      return row ? { data: row.data, expiresAt: new Date(row.expires_at).getTime() } : null
    },
    async list(currentId, version) {
      const result = await pool.query(
        `SELECT data, expires_at, id = $1 AS is_current FROM app_sessions
         WHERE expires_at > NOW() AND data->>'authorizationVersion' = $2
         ORDER BY data->>'loggedInAt' DESC`,
        [currentId, String(version)],
      )
      return result.rows.map((row) =>
        sessionSummary(row.data, new Date(row.expires_at).getTime(), row.is_current))
    },
    async revoke(reference) {
      const result = await pool.query(
        `DELETE FROM app_sessions WHERE data->>'reference' = $1 AND expires_at > NOW()
         RETURNING data->>'username' AS username`,
        [reference],
      )
      return result.rows[0]?.username ?? null
    },
    async destroy(id) {
      const result = await pool.query(
        "DELETE FROM app_sessions WHERE id = $1 RETURNING data->>'username' AS username", [id],
      )
      return result.rows[0]?.username
    },
    async destroyByUsername(username) {
      const result = await pool.query(
        "DELETE FROM app_sessions WHERE data->>'username' = $1 RETURNING expires_at > NOW() AS active",
        [username],
      )
      return result.rows.filter((row) => row.active).length
    },
    async destroyByRole(role) {
      const result = await pool.query(
        "DELETE FROM app_sessions WHERE data->>'role' = $1 RETURNING expires_at > NOW() AS active",
        [role],
      )
      return result.rows.filter((row) => row.active).length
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
