require('dotenv').config({ quiet: true })

const crypto = require('node:crypto')
const express = require('express')
const neo4j = require('neo4j-driver')
const { Pool } = require('pg')
const {
  createMemorySessionStore,
  createPostgresSessionStore,
} = require('./sessionStore')
const {
  createMemoryAuditLogStore,
  createPostgresAuditLogStore,
} = require('./auditLog')

const {
  standardPermissions, requiredAdminPermissions, builtInRoles,
  userUpdatePermissions, canManageRole, effectivePermissions,
} = require('./permissions')

const app = express()
const port = Number(process.env.PORT || 3001)
const authorizationVersion = 10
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
const auditStore = postgresPool
  ? createPostgresAuditLogStore(postgresPool)
  : createMemoryAuditLogStore()
const auditStoreReady = auditStore.initialize()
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
    await auditStoreReady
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

function auditLog(event, details = {}) {
  console.info(
    JSON.stringify({
      event,
      ...details,
      at: new Date().toISOString(),
    }),
  )
  const {
    actor,
    username,
    role,
    changedPassword,
    changedRole,
    disabled,
  } = details
  void auditStoreReady
    .then(() =>
      auditStore.record({
        eventType: event,
        actorUsername: actor || null,
        targetUsername: username || null,
        metadata: {
          ...(role === undefined ? {} : { role }),
          ...(changedPassword === undefined ? {} : { changedPassword }),
          ...(changedRole === undefined ? {} : { changedRole }),
          ...(disabled === undefined ? {} : { disabled }),
        },
      }),
    )
    .catch((error) => {
      console.error('Unable to persist audit event:', error)
    })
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
  if (!storedSession || storedSession.data.authorizationVersion !== authorizationVersion) {
    return null
  }

  const expiresAt = Date.now() + sessionTtlMs
  await sessionStore.touch(sessionId, storedSession.data, expiresAt)
  const { role, permissions } = storedSession.data
  return { id: sessionId, ...storedSession.data, permissions: effectivePermissions(role, permissions) }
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

async function runNeo4jTransaction(callback) {
  if (!neo4jDriver) {
    throw new Error('Neo4j is not configured. Set NEO4J_PASSWORD in backend/.env.')
  }

  const session = neo4jDriver.session()
  try {
    return await session.executeWrite(callback)
  } finally {
    await session.close()
  }
}

function isValidUsername(username) {
  return (
    typeof username === 'string' &&
    /^[a-zA-Z0-9._-]{3,64}$/.test(username)
  )
}

function isValidRole(role) {
  return (
    typeof role === 'string' &&
    /^[a-z][a-z0-9._-]{1,63}$/.test(role)
  )
}

function isValidPermission(permission) {
  return (
    typeof permission === 'string' &&
    /^[a-z][a-z0-9._-]{1,63}:[a-z][a-z0-9._-]{1,63}$/.test(permission)
  )
}

function isValidPermissionList(permissions) {
  return (
    Array.isArray(permissions) &&
    permissions.length <= 100 &&
    new Set(permissions).size === permissions.length &&
    permissions.every(isValidPermission)
  )
}

function isValidPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= 12 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  )
}

function isProductionDemoLogin(username) {
  return isProduction && username === 'demo'
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  return {
    salt: salt.toString('hex'),
    hash: crypto.scryptSync(password, salt, 64).toString('hex'),
  }
}

class UserManagementError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Take the same write lock before any authorization reads. Neo4j holds it
// until commit, including after the temporary property has been removed.
async function runManagementWrite(actor, callback) {
  return runNeo4jTransaction(async (transaction) => {
    const lock = await transaction.run(
      `MATCH (guard:Role {name: 'admin'})
       SET guard._managementLock = true
       REMOVE guard._managementLock
       RETURN guard.name AS lockedRole`,
    )
    if (lock.records.length !== 1) {
      throw new UserManagementError(503, 'Admin role is missing or ambiguous.')
    }
    const live = await transaction.run(
      `MATCH (actor:USER {username: $username})-[:HAS_ROLE]->(r:Role {name: $role})
       WHERE coalesce(actor.disabled, false) = false
       OPTIONAL MATCH (r)-[:GRANTS]->(p:Permission)
       RETURN collect(DISTINCT p.name) AS liveGrants`,
      { username: actor.username, role: actor.role },
    )
    const grants = live.records[0]?.get('liveGrants') ?? []
    if (!actor.permissions.every((permission) => grants.includes(permission))) {
      throw new UserManagementError(403, 'Authorization changed. Please sign in again.')
    }
    return callback(transaction)
  })
}

function checkScope(actor, role, permissions) {
  if (!canManageRole(actor, role, permissions)) {
    throw new UserManagementError(403, 'Role exceeds your management permissions.')
  }
}

async function checkTargetRole(transaction, actor, role, missingStatus = 400) {
  const result = await transaction.run(
    `MATCH (target:Role {name: $role})
     OPTIONAL MATCH (target)-[:GRANTS]->(p:Permission)
     RETURN target.name AS targetRole, collect(DISTINCT p.name) AS targetGrants`,
    { role },
  )
  if (result.records.length !== 1) {
    throw new UserManagementError(missingStatus, 'Role does not exist or is ambiguous.')
  }
  const grants = result.records[0].get('targetGrants')
  checkScope(actor, role, grants)
  return grants
}

async function grantPermissions(transaction, actor, role, permissions, existing = []) {
  checkScope(actor, role, permissions)
  if (permissions.some((name) => !standardPermissions.includes(name) && !existing.includes(name))) {
    throw new UserManagementError(400, 'Unknown permission. Use a permission from the catalog.')
  }
  // Only migrations may provision permission nodes.
  const result = await transaction.run(
    `MATCH (role:Role {name: $role})
     UNWIND $permissions AS name
     MATCH (permission:Permission {name: name})
     MERGE (role)-[:GRANTS]->(permission)
     RETURN collect(DISTINCT permission.name) AS granted`,
    { role, permissions },
  )
  if (result.records[0].get('granted').length !== permissions.length) {
    throw new UserManagementError(503, 'Permission catalog is incomplete. Check migrations.')
  }
}

async function getUserAuthorization(username) {
  const records = await runNeo4jQuery(
    `MATCH (user:USER {username: $username})
     OPTIONAL MATCH (user)-[:HAS_ROLE]->(role:Role)
     OPTIONAL MATCH (role)-[:GRANTS]->(permission:Permission)
     RETURN user.passwordHash AS passwordHash,
       user.passwordSalt AS passwordSalt,
       coalesce(user.disabled, false) AS disabled,
       role.name AS role,
       collect(DISTINCT permission.name) AS permissions`,
    { username },
  )
  const authorization = records[0]
  if (!authorization) {
    return null
  }

  return {
    passwordHash: authorization.get('passwordHash'),
    passwordSalt: authorization.get('passwordSalt'),
    disabled: authorization.get('disabled') === true,
    role: authorization.get('role'),
    permissions: effectivePermissions(
      authorization.get('role'), authorization.get('permissions').filter(Boolean),
    ),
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
    auditLog('login_throttled', { username })
    response.setHeader('Retry-After', String(loginWindowMs / 1000))
    response.status(429).json({ error: 'Too many login attempts' })
    return
  }

  if (typeof username !== 'string' || typeof password !== 'string') {
    recordFailedLogin(loginKey)
    auditLog('login_failed', { username: typeof username === 'string' ? username : null })
    response.status(401).json({ error: 'Invalid username or password' })
    return
  }

  try {
    if (isProductionDemoLogin(username)) {
      recordFailedLogin(loginKey)
      auditLog('login_rejected_seeded_account', { username })
      response.status(401).json({ error: 'Invalid username or password' })
      return
    }

    const authorization = await getUserAuthorization(username)
    if (
      !authorization ||
      authorization.disabled ||
      !passwordsMatch(
        password,
        authorization.passwordHash,
        authorization.passwordSalt,
      )
    ) {
      recordFailedLogin(loginKey)
      auditLog('login_failed', { username })
      response.status(401).json({ error: 'Invalid username or password' })
      return
    }

    failedLogins.delete(loginKey)
    const sessionData = {
      authorizationVersion,
      username,
      role: authorization.role,
      permissions: authorization.permissions,
    }
    const sessionId = await sessionStore.create(
      sessionData,
      Date.now() + sessionTtlMs,
    )
    setSessionCookie(response, sessionId)
    auditLog('login_succeeded', { username, role: authorization.role })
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
  requirePermission('roles:read'),
  async (request, response) => {
    try {
      const records = await runNeo4jQuery(
        `MATCH (role:Role)
         OPTIONAL MATCH (role)-[:GRANTS]->(permission:Permission)
         RETURN role.name AS role, collect(DISTINCT permission.name) AS permissions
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
  '/api/audit-log',
  requireAuthentication,
  requirePermission('audit:read'),
  async (request, response) => {
    const requestedLimit = Number(request.query.limit || 100)
    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 200)
      : 100
    try {
      await auditStoreReady
      response.json(await auditStore.list(limit))
    } catch (error) {
      console.error('Unable to query audit log:', error)
      response.status(503).json({ error: 'Audit log is unavailable' })
    }
  },
)

app.post(
  '/api/access-control/roles',
  requireAuthentication,
  requirePermission('roles:manage'),
  async (request, response) => {
    const { role, permissions = [] } = request.body || {}
    if (builtInRoles.includes(role)) {
      response.status(409).json({ error: 'Built-in role names are reserved.' })
      return
    }
    if (!isValidRole(role) || !isValidPermissionList(permissions)) {
      response.status(400).json({ error: 'Invalid role or permissions.' })
      return
    }

    try {
      await runManagementWrite(request.session, async (transaction) => {
        const roleResult = await transaction.run(
          `OPTIONAL MATCH (existing:Role {name: $role})
           WITH existing
           WHERE existing IS NULL
           CREATE (role:Role {name: $role})
           RETURN role`,
          { role },
        )
        if (roleResult.records.length === 0) {
          throw new UserManagementError(409, 'Role already exists.')
        }
        await grantPermissions(transaction, request.session, role, permissions)
      })
      auditLog('role_created', {
        actor: request.session.username,
        username: null,
        role,
      })
      response.status(201).json({ role, permissions })
    } catch (error) {
      if (error instanceof UserManagementError) {
        response.status(error.status).json({ error: error.message })
        return
      }
      console.error('Unable to create role:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

app.patch(
  '/api/access-control/roles/:role',
  requireAuthentication,
  requirePermission('roles:manage'),
  async (request, response) => {
    const role = request.params.role
    const { permissions } = request.body || {}
    if (!isValidRole(role) || !isValidPermissionList(permissions)) {
      response.status(400).json({ error: 'Invalid role or permissions.' })
      return
    }

    if (effectivePermissions(role, permissions).length !== permissions.length) {
      response.status(409).json({ error: 'These permissions exceed the limits for this built-in role.' })
      return
    }

    if (
      role === 'admin' &&
      !requiredAdminPermissions.every((permission) =>
        permissions.includes(permission),
      )
    ) {
      response.status(409).json({
        error: 'The admin role must retain its required management permissions.',
      })
      return
    }

    try {
      await runManagementWrite(request.session, async (transaction) => {
        const existing = await checkTargetRole(transaction, request.session, role, 404)
        await transaction.run(
          `MATCH (role:Role {name: $role})
           OPTIONAL MATCH (role)-[grant:GRANTS]->()
           DELETE grant`,
          { role },
        )
        await grantPermissions(transaction, request.session, role, permissions, existing)
      })
      await sessionStore.destroyByRole(role)
      auditLog('role_updated', {
        actor: request.session.username,
        username: null,
        role,
        changedRole: true,
      })
      if (request.session.role === role) {
        response.setHeader('X-Session-Invalidated', 'true')
      }
      response.json({ role, permissions })
    } catch (error) {
      if (error instanceof UserManagementError) {
        response.status(error.status).json({ error: error.message })
        return
      }
      console.error('Unable to update role:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

app.delete(
  '/api/access-control/roles/:role',
  requireAuthentication,
  requirePermission('roles:manage'),
  async (request, response) => {
    const role = request.params.role
    if (!isValidRole(role) || builtInRoles.includes(role)) {
      response.status(400).json({ error: 'Invalid role or protected built-in role.' })
      return
    }

    try {
      await runManagementWrite(request.session, async (transaction) => {
        await checkTargetRole(transaction, request.session, role, 404)
        const assignedResult = await transaction.run(
          `MATCH (user:USER)-[:HAS_ROLE]->(role:Role {name: $role})
           RETURN count(user) AS count`,
          { role },
        )
        const assignedCount = assignedResult.records[0].get('count')
        const count =
          typeof assignedCount === 'number'
            ? assignedCount
            : assignedCount.toNumber()
        if (count > 0) {
          throw new UserManagementError(
            409,
            'Role cannot be deleted while assigned to users.',
          )
        }
        const roleResult = await transaction.run(
          `MATCH (role:Role {name: $role})
           DETACH DELETE role
           RETURN 1 AS deleted`,
          { role },
        )
        if (roleResult.records.length === 0) {
          throw new UserManagementError(404, 'Role not found.')
        }
      })
      auditLog('role_deleted', {
        actor: request.session.username,
        username: null,
        role,
      })
      response.status(204).end()
    } catch (error) {
      if (error instanceof UserManagementError) {
        response.status(error.status).json({ error: error.message })
        return
      }
      console.error('Unable to delete role:', error)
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
         RETURN user.username AS username, collect(role.name) AS roles,
           coalesce(user.disabled, false) AS disabled
         ORDER BY user.username`,
      )
      response.json(
        records.map((record) => ({
          username: record.get('username'),
          roles: record.get('roles').filter(Boolean),
          disabled: record.get('disabled') === true,
        })),
      )
    } catch (error) {
      console.error('Unable to query managed users:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

app.post(
  '/api/users/manage',
  requireAuthentication,
  requirePermission('users:create'),
  async (request, response) => {
    const { username, password, role = 'user' } = request.body || {}
    if (
      !isValidUsername(username) ||
      !isValidPassword(password) ||
      !isValidRole(role)
    ) {
      response.status(400).json({
        error:
          'Username must be 3-64 characters, password must be at least 12 characters with upper/lowercase, a number, and a symbol, and the role must be valid.',
      })
      return
    }

    if (role !== 'user' && !request.session.permissions.includes('users:assign-role')) {
      response.status(403).json({ error: 'Role assignment permission required.' })
      return
    }
    const credentials = hashPassword(password)
    try {
      await runManagementWrite(request.session, async (transaction) => {
        await checkTargetRole(transaction, request.session, role)
        const result = await transaction.run(
          `MATCH (role:Role {name: $role})
           OPTIONAL MATCH (existing:USER {username: $username})
           WITH role, existing
           WHERE existing IS NULL
           CREATE (user:USER {
             id: randomUUID(),
             username: $username,
             passwordHash: $passwordHash,
             passwordSalt: $passwordSalt,
             disabled: false,
             createdAt: datetime()
           })
           CREATE (user)-[:HAS_ROLE]->(role)
           RETURN user.username AS username`,
          {
            username,
            role,
            passwordHash: credentials.hash,
            passwordSalt: credentials.salt,
          },
        )
        if (result.records.length === 0) {
          throw new UserManagementError(409, 'User already exists or role is invalid.')
        }
      })

      auditLog('user_created', {
        actor: request.session.username,
        username,
        role,
      })
      response.status(201).json({ username, role })
    } catch (error) {
      if (error instanceof UserManagementError) {
        response.status(error.status).json({ error: error.message })
        return
      }

      console.error('Unable to create managed user:', error)
      response.status(503).json({ error: 'Neo4j is unavailable' })
    }
  },
)

app.patch(
  '/api/users/manage/:username',
  requireAuthentication,
  requirePermission('users:update'),
  async (request, response) => {
    const username = request.params.username
    const { password, role, disabled } = request.body || {}
    if (
      !isValidUsername(username) ||
      (password !== undefined && !isValidPassword(password)) ||
      (role !== undefined && !isValidRole(role)) ||
      (disabled !== undefined && typeof disabled !== 'boolean') ||
      (password === undefined && role === undefined && disabled === undefined)
    ) {
      response.status(400).json({ error: 'Invalid user update.' })
      return
    }

    const required = userUpdatePermissions({ password, role, disabled })
    if (!required.every((permission) => request.session.permissions.includes(permission))) {
      response.status(403).json({ error: 'Missing permission for a requested user change.' })
      return
    }
    const credentials = password === undefined ? null : hashPassword(password)
    try {
      await runManagementWrite(request.session, async (transaction) => {
        const currentResult = await transaction.run(
          `MATCH (user:USER {username: $username})
           OPTIONAL MATCH (user)-[:HAS_ROLE]->(role:Role)
           RETURN user.disabled AS disabled, collect(role.name) AS roles`,
          { username },
        )
        const current = currentResult.records[0]
        if (!current) {
          throw new UserManagementError(404, 'User not found.')
        }

        const currentRoles = current.get('roles').filter(Boolean)
        if (request.session.role === 'manager' && currentRoles.length === 0) {
          throw new UserManagementError(403, 'Managers can only update standard user accounts.')
        }
        for (const name of currentRoles) {
          await checkTargetRole(transaction, request.session, name)
        }
        const isCurrentAdmin =
          currentRoles.includes('admin') &&
          current.get('disabled') !== true &&
          !isProductionDemoLogin(username)
        const isDemotingAdmin =
          isCurrentAdmin && role !== undefined && role !== 'admin'
        const isDisablingAdmin = isCurrentAdmin && disabled === true
        if (isDemotingAdmin || isDisablingAdmin) {
          const adminResult = await transaction.run(
            `MATCH (admin:USER)-[:HAS_ROLE]->(:Role {name: 'admin'})
             WHERE coalesce(admin.disabled, false) = false
               AND ($production = false OR admin.username <> 'demo')
             RETURN count(DISTINCT admin) AS count`,
            { production: isProduction },
          )
          const adminCount = adminResult.records[0].get('count')
          const activeAdminCount =
            typeof adminCount === 'number' ? adminCount : adminCount.toNumber()
          if (activeAdminCount <= 1) {
            throw new UserManagementError(
              409,
              'The last active admin cannot be demoted or disabled.',
            )
          }
        }

        if (role !== undefined) {
          await checkTargetRole(transaction, request.session, role)
          await transaction.run(
            `MATCH (user:USER {username: $username})
             OPTIONAL MATCH (user)-[old:HAS_ROLE]->()
             DELETE old
             WITH DISTINCT user
             MATCH (role:Role {name: $role})
             CREATE (user)-[:HAS_ROLE]->(role)`,
            { username, role },
          )
        }

        if (credentials) {
          await transaction.run(
            `MATCH (user:USER {username: $username})
             SET user.passwordHash = $passwordHash,
                 user.passwordSalt = $passwordSalt`,
            {
              username,
              passwordHash: credentials.hash,
              passwordSalt: credentials.salt,
            },
          )
        }

        if (disabled !== undefined) {
          await transaction.run(
            `MATCH (user:USER {username: $username})
             SET user.disabled = $disabled`,
            { username, disabled },
          )
        }

      })

      await sessionStore.destroyByUsername(username)
      auditLog('user_updated', {
        actor: request.session.username,
        username,
        changedPassword: credentials !== null,
        changedRole: role !== undefined,
        disabled: disabled === undefined ? undefined : disabled,
      })
      response.json({ username, role, disabled })
    } catch (error) {
      if (error instanceof UserManagementError) {
        response.status(error.status).json({ error: error.message })
        return
      }

      console.error('Unable to update managed user:', error)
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
      const users = records.map((record) => {
        const { username, name, position, age } = record.get('user').properties
        return { username, name, position, age }
      })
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
  runNeo4jTransaction,
  startServer,
}
