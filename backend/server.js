require('dotenv').config({ quiet: true })

const crypto = require('node:crypto')
const express = require('express')
const neo4j = require('neo4j-driver')

const app = express()
const port = Number(process.env.PORT || 3001)
const sessionTtlMs = 15 * 60_000
const sessionCookieName = 'from_the_top_session'
const demoUsername = process.env.DEMO_USERNAME || 'demo'
const demoPassword = process.env.DEMO_PASSWORD || 'demo'

const passwordSalt = crypto.randomBytes(16)
const passwordHash = crypto.scryptSync(demoPassword, passwordSalt, 64)
const sessions = new Map()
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

function parseCookies(request) {
  const header = request.headers.cookie
  if (!header) {
    return {}
  }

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
}

function setSessionCookie(response, sessionId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.setHeader(
    'Set-Cookie',
    `${sessionCookieName}=${encodeURIComponent(sessionId)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${sessionTtlMs / 1000}${secure}`,
  )
}

function clearSessionCookie(response) {
  response.setHeader(
    'Set-Cookie',
    `${sessionCookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
  )
}

function getSessionId(request) {
  return parseCookies(request)[sessionCookieName]
}

function getAuthenticatedSession(request) {
  const sessionId = getSessionId(request)
  if (!sessionId) {
    return null
  }

  const session = sessions.get(sessionId)
  if (!session || Date.now() - session.lastActivity > sessionTtlMs) {
    sessions.delete(sessionId)
    return null
  }

  session.lastActivity = Date.now()
  return session
}

function requireAuthentication(request, response, next) {
  const sessionId = getSessionId(request)
  const session = getAuthenticatedSession(request)
  if (!session) {
    clearSessionCookie(response)
    response.status(401).json({ error: 'Authentication required' })
    return
  }

  setSessionCookie(response, sessionId)
  request.session = session
  next()
}

function passwordsMatch(password) {
  const candidateHash = crypto.scryptSync(password, passwordSalt, 64)
  return crypto.timingSafeEqual(candidateHash, passwordHash)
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

app.post('/api/login', (request, response) => {
  const { username, password } = request.body || {}

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    username !== demoUsername ||
    !passwordsMatch(password)
  ) {
    response.status(401).json({ error: 'Invalid username or password' })
    return
  }

  const sessionId = crypto.randomBytes(32).toString('hex')
  sessions.set(sessionId, {
    username,
    lastActivity: Date.now(),
  })
  setSessionCookie(response, sessionId)
  response.json({ username })
})

app.get('/api/session', (request, response) => {
  const sessionId = getSessionId(request)
  const session = getAuthenticatedSession(request)
  if (!session) {
    response.status(401).json({ error: 'Not authenticated' })
    return
  }

  setSessionCookie(response, sessionId)
  response.json({ username: session.username })
})

app.post('/api/logout', (request, response) => {
  const sessionId = parseCookies(request)[sessionCookieName]
  if (sessionId) {
    sessions.delete(sessionId)
  }
  clearSessionCookie(response)
  response.status(204).end()
})

app.get('/api/hello', requireAuthentication, (request, response) => {
  response.json({ message: 'Hello World!' })
})

app.get('/api/users', requireAuthentication, async (request, response) => {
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
})

async function closeNeo4j() {
  if (neo4jDriver) {
    await neo4jDriver.close()
  }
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
