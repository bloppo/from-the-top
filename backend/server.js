const crypto = require('node:crypto')
const express = require('express')

const app = express()
const port = Number(process.env.PORT || 3001)
const sessionTtlMs = 60_000
const sessionCookieName = 'from_the_top_session'
const demoUsername = process.env.DEMO_USERNAME || 'demo'
const demoPassword = process.env.DEMO_PASSWORD || 'demo'

const passwordSalt = crypto.randomBytes(16)
const passwordHash = crypto.scryptSync(demoPassword, passwordSalt, 64)
const sessions = new Map()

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

function getAuthenticatedSession(request) {
  const sessionId = parseCookies(request)[sessionCookieName]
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
  const session = getAuthenticatedSession(request)
  if (!session) {
    clearSessionCookie(response)
    response.status(401).json({ error: 'Authentication required' })
    return
  }

  request.session = session
  next()
}

function passwordsMatch(password) {
  const candidateHash = crypto.scryptSync(password, passwordSalt, 64)
  return crypto.timingSafeEqual(candidateHash, passwordHash)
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
  const session = getAuthenticatedSession(request)
  if (!session) {
    response.status(401).json({ error: 'Not authenticated' })
    return
  }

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

app.listen(port, () => {
  console.log(`Server started on port ${port}`)
})
