require('dotenv').config({ quiet: true })

const crypto = require('node:crypto')
const express = require('express')
const neo4j = require('neo4j-driver')
const { Pool } = require('pg')
const {
  createMemorySessionStore,
  createPostgresSessionStore,
} = require('./sessionStore')

const app = express()
const port = Number(process.env.PORT || 3001)
const sessionTtlMs = 15 * 60_000
const sessionCookieName = 'from_the_top_session'
const loginWindowMs = 15 * 60_000
const loginFailureLimit = 5
const isProduction = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'
const postgresConfigured = Boolean(process.env.DATABASE_URL)

if (
  isProduction &&
  (!process.env.NEO4J_URI ||
    !process.env.NEO4J_USERNAME ||
    !process.env.NEO4J_PASSWORD)
) {
  throw new Error(
    'NEO4J_URI, NEO4J_USERNAME, and NEO4J_PASSWORD must be configured in production.',
  )
}

if (isProduction && !postgresConfigured) {
  throw new Error('DATABASE_URL must be configured in production.')
}

const postgresPool = postgresConfigured && !isTest
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null
const sessionStore = postgresPool
  ? createPostgresSessionStore(postgresPool, sessionTtlMs)
  : createMemorySessionStore()
const sessionStoreReady = sessionStore.initialize()
const failedLogins = new Map()
const neo4jConfigured = Boolean(process.env.NEO4J_PASSWORD)
const neo4jDriver = neo4jConfigured
  ? neo4j.driver(
      process.env.NEO4J_URI || 'bolt://localhost:7687',
      neo4j.auth.basic(
        process.env.NEO4J_USERNAME || 'neo4j',
        process.env.NEO4J_PASSWORD,
      ),
        {disableLosslessIntegers: true},
    )
  : null

app.use(express.json())

app.get('/api/health/ready', async (request, response) => {
  if (!neo4jDriver || !postgresPool) {
    response.status(503).json({
      status: 'not_ready',
      neo4j: neo4jDriver ? 'ready' : 'unavailable',
      postgres: postgresPool ? 'unknown' : 'unavailable',
    })
    return
  }

  try {
    await neo4jDriver.verifyConnectivity()
    await sessionStoreReady
    response.json({ status: 'ready', neo4j: 'ready', postgres: 'ready' })
  } catch (error) {
    console.error('Readiness check failed:', error)
    response.status(503).json({
      status: 'not_ready',
      neo4j: 'unavailable',
      postgres: 'unavailable',
    })
  }
})

function parseCookies(request) {
  const header = request.headers.cookie
  if (!header) {
    return {}
  }

  try {
    return Object.fromEntries(
      header.split(';').map((part) => {
        const separatorIndex = part.indexOf('=')
        if (separatorIndex === -1) {
          return [part.trim(), '']
        }

        return [
          part.slice(0, separatorIndex).trim(),
          decodeURIComponent(part.slice(separatorIndex + 1).trim()),
        ]
      }),
    )
  } catch {
    return {}
  }
}

function setSessionCookie(response, sessionId) {
  const secure = isProduction ? '; Secure' : ''
  const sameSite = isProduction ? 'Strict' : 'Lax'
  response.setHeader(
    'Set-Cookie',
    `${sessionCookieName}=${encodeURIComponent(sessionId)}; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=${sessionTtlMs / 1000}${secure}`,
  )
}

function clearSessionCookie(response) {
  const secure = isProduction ? '; Secure' : ''
  const sameSite = isProduction ? 'Strict' : 'Lax'
  response.setHeader(
    'Set-Cookie',
    `${sessionCookieName}=; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=0${secure}`,
  )
}

function getSessionId(request) {
  return parseCookies(request)[sessionCookieName]
}

function getLoginKey(request, username) {
  return `${request.socket.remoteAddress || 'unknown'}:${username}`
}

function isLoginThrottled(key) {
  const attempt = failedLogins.get(key)
  if (!attempt || Date.now() - attempt.firstFailureAt >= loginWindowMs) {
    failedLogins.delete(key)
    return false
  }

  return attempt.failures >= loginFailureLimit
}

function recordFailedLogin(key) {
  const now = Date.now()
  const attempt = failedLogins.get(key)
  if (!attempt || now - attempt.firstFailureAt >= loginWindowMs) {
    failedLogins.set(key, { failures: 1, firstFailureAt: now })
    return
  }

  attempt.failures += 1
}

async function getAuthenticatedSession(request) {
  const sessionId = getSessionId(request)
  if (!sessionId) {
    return null
  }

  const storedSession = await sessionStore.get(sessionId)
  if (!storedSession) {
    return null
  }

  const expiresAt = Date.now() + sessionTtlMs
  await sessionStore.touch(sessionId, storedSession.data, expiresAt)
  return { id: sessionId, ...storedSession.data }
}

async function requireAuthentication(request, response, next) {
  try {
    await sessionStoreReady
    const sessionId = getSessionId(request)
    const session = await getAuthenticatedSession(request)
    if (!session) {
      clearSessionCookie(response)
      response.status(401).json({ error: 'Authentication required' })
      return
    }

    setSessionCookie(response, sessionId)
    request.session = session
    next()
  } catch (error) {
    console.error('Session store unavailable:', error)
    response.status(503).json({ error: 'Session service unavailable' })
  }
}

function requirePermission(permission) {
  return (request, response, next) => {
    if (!request.session?.permissions?.includes(permission)) {
      response.status(403).json({ error: 'Forbidden' })
      return
    }

    next()
  }
}

function passwordsMatch(password, storedHash, storedSalt) {
  if (typeof storedHash !== 'string' || typeof storedSalt !== 'string') {
    return false
  }

  try {
    const candidateHash = crypto.scryptSync(
      password,
      Buffer.from(storedSalt, 'hex'),
      64,
    )
    const passwordHash = Buffer.from(storedHash, 'hex')
    return (
      candidateHash.length === passwordHash.length &&
      crypto.timingSafeEqual(candidateHash, passwordHash)
    )
  } catch {
    return false
  }
}

async function runNeo4jQuery(query, parameters = {}) {
  if (!neo4jDriver) {
    throw new Error('Neo4j is not configured. Set NEO4J_PASSWORD in backend/.env.')
  }

  const session = neo4jDriver.session()
  try {
    const result = await session.run(query, parameters)
    return result.records
  } finally {
    await session.close()
  }
}

async function getUserAuthorization(username) {
  const records = await runNeo4jQuery(
    `MATCH (user:USER {username: $username})
     OPTIONAL MATCH (user)-[:HAS_ROLE]->(role:Role)
     OPTIONAL MATCH (role)-[:GRANTS]->(permission:Permission)
     RETURN user.passwordHash AS passwordHash,
       user.passwordSalt AS passwordSalt,
       role.name AS role,
       collect(permission.name) AS permissions`,
    { username },
  )
  const authorization = records[0]
  if (!authorization) {
    return null
  }

  return {
    passwordHash: authorization.get('passwordHash'),
    passwordSalt: authorization.get('passwordSalt'),
    role: authorization.get('role'),
    permissions: authorization.get('permissions').filter(Boolean),
  }
}

app.post('/api/login', async (request, response) => {
  try {
    await sessionStoreReady
  } catch (error) {
    console.error('Session store unavailable:', error)
    response.status(503).json({ error: 'Session service unavailable' })
    return
  }

  const { username, password } = request.body || {}
  const loginKey = getLoginKey(
    request,
    typeof username === 'string' ? username : '',
  )

  response.setHeader('Cache-Control', 'no-store')
  if (isLoginThrottled(loginKey)) {
    response.setHeader('Retry-After', String(loginWindowMs / 1000))
    response.status(429).json({ error: 'Too many login attempts' })
    return
  }

  if (typeof username !== 'string' || typeof password !== 'string') {
    recordFailedLogin(loginKey)
    response.status(401).json({ error: 'Invalid username or password' })
    return
  }

  try {
    const authorization = await getUserAuthorization(username)
    if (
      !authorization ||
      !passwordsMatch(
        password,
        authorization.passwordHash,
        authorization.passwordSalt,
      )
    ) {
      recordFailedLogin(loginKey)
      response.status(401).json({ error: 'Invalid username or password' })
      return
    }

    failedLogins.delete(loginKey)
    const sessionData = {
      username,
      role: authorization.role,
      permissions: authorization.permissions,
    }
    const sessionId = await sessionStore.create(
      sessionData,
      Date.now() + sessionTtlMs,
    )
    setSessionCookie(response, sessionId)
    response.json({
      username,
      role: authorization.role,
      permissions: authorization.permissions,
    })
  } catch (error) {
    console.error('Unable to load user authorization:', error)
    response.status(503).json({ error: 'Authorization service unavailable' })
  }
})

app.get('/api/session', async (request, response) => {
  response.setHeader('Cache-Control', 'no-store')
  try {
    await sessionStoreReady
    const sessionId = getSessionId(request)
    const session = await getAuthenticatedSession(request)
    if (!session) {
      response.status(401).json({ error: 'Not authenticated' })
      return
    }

    setSessionCookie(response, sessionId)
    response.json({
      username: session.username,
      role: session.role,
      permissions: session.permissions,
    })
  } catch (error) {
    console.error('Session store unavailable:', error)
    response.status(503).json({ error: 'Session service unavailable' })
  }
})

app.post('/api/logout', async (request, response) => {
  response.setHeader('Cache-Control', 'no-store')
  const sessionId = parseCookies(request)[sessionCookieName]
  try {
    await sessionStoreReady
    if (sessionId) {
      await sessionStore.destroy(sessionId)
    }
  } catch (error) {
    console.error('Unable to destroy session:', error)
  }
  clearSessionCookie(response)
  response.status(204).end()
})

app.get('/api/hello', requireAuthentication, (request, response) => {
  response.json({ message: 'Hello World!' })
})

app.get(
  '/api/access-control',
  requireAuthentication,
  requirePermission('access-control:read'),
  async (request, response) => {
    try {
      const records = await runNeo4jQuery(
        `MATCH (role:Role)-[:GRANTS]->(permission:Permission)
         RETURN role.name AS role, collect(permission.name) AS permissions
         ORDER BY role.name`,
      )
      const roles = records.map((record) => ({
        role: record.get('role'),
        permissions: record.get('permissions'),
      }))
      response.json(roles)
    } catch (error) {
      console.error('Unable to query access control data:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

app.get(
  '/api/users/manage',
  requireAuthentication,
  requirePermission('users:read'),
  async (request, response) => {
    try {
      const records = await runNeo4jQuery(
        `MATCH (user:USER)
         OPTIONAL MATCH (user)-[:HAS_ROLE]->(role:Role)
         RETURN user.username AS username, collect(role.name) AS roles
         ORDER BY user.username`,
      )
      response.json(
        records.map((record) => ({
          username: record.get('username'),
          roles: record.get('roles').filter(Boolean),
        })),
      )
    } catch (error) {
      console.error('Unable to query managed users:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

app.get(
  '/api/users',
  requireAuthentication,
  requirePermission('users:read'),
  async (request, response) => {
    try {
      const records = await runNeo4jQuery(
        'MATCH (user:USER) RETURN user ORDER BY user.username',
      )
      const users = records.map((record) => record.get('user').properties)
      response.json(users)
    } catch (error) {
      console.error('Unable to query Neo4j:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

async function closeNeo4j() {
  if (neo4jDriver) {
    await neo4jDriver.close()
  }
  await sessionStore.close()
}

async function startServer() {
  if (neo4jDriver) {
    try {
      await neo4jDriver.verifyConnectivity()
      console.log('Connected to Neo4j')
    } catch (error) {
      console.error('Unable to connect to Neo4j:', error)
    }
  } else {
    console.warn('Neo4j is not configured; /api/users will be unavailable.')
  }

  return app.listen(port, () => {
    console.log(`Server started on port ${port}`)
  })
}

if (require.main === module) {
  void startServer()

  process.once('SIGINT', () => {
    void closeNeo4j().finally(() => process.exit(0))
  })

  process.once('SIGTERM', () => {
    void closeNeo4j().finally(() => process.exit(0))
  })
}

module.exports = {
  app,
  closeNeo4j,
  runNeo4jQuery,
  startServer,
}
