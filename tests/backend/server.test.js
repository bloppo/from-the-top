const request = require('supertest')
const { readMigrations, getMigrationVariables } = require('../../backend/migrate')

const {
  standardPermissions, requiredAdminPermissions, managerPermissions, auditorPermissions,
} = require('../../backend/permissions')
let mockRole
let mockPermissions
let mockAdminCount
let mockAccountRoles
let mockGrants
const mockQueries = []

jest.mock('neo4j-driver', () => ({
  auth: {
    basic: jest.fn(() => ({ username: 'neo4j', password: 'test' })),
  },
  driver: jest.fn(() => ({
    session: jest.fn(() => {
      const session = {
        run: jest.fn(async (query, parameters = {}) => {
          mockQueries.push(query)
          const row = (values) => ({ records: [{ get: (key) => values[key] }] })
          if (query.includes('AS lockedRole')) return row({ lockedRole: 'admin' })
          if (query.includes('AS liveGrants')) return row({ liveGrants: mockPermissions })
          if (query.includes('AS targetGrants')) {
            if (parameters.role === 'missing') return { records: [] }
            return row({ targetGrants: mockGrants[parameters.role] ?? [] })
          }
          if (query.includes('AS granted')) return row({ granted: parameters.permissions })
          if (query.includes('AS deleted')) return row({ deleted: 1 })
          if (query.includes('count(DISTINCT admin)')) return row({ count: mockAdminCount })
          if (query.includes('count(user)')) return row({ count: 0 })
          if (query.includes('RETURN user.disabled AS disabled')) {
            return row({ disabled: false, roles: mockAccountRoles[parameters.username] ?? ['user'] })
          }
          if (query.includes('user.username AS username')) {
            return row({ username: parameters.username ?? 'demo', roles: ['admin'], disabled: false })
          }
          if (query.includes('AS passwordHash')) {
            if (parameters.username === 'missing') return { records: [] }
            return row({
              passwordHash: 'eaeb9de14fdf8fbe76b0f5162b75e43d173bbffaa7f944f4835faa7652bd4c569924caf3fe088b73b5f22e617e8ac1a49ab779bfef1b06dc77374b5ae74514cd',
              passwordSalt: 'aa74a994b49d3cabd60d85b68cf9ffec',
              role: mockRole,
              permissions: mockPermissions,
              disabled: false,
            })
          }
          if (query.includes('RETURN role.name AS role')) {
            return row({ role: 'admin', permissions: mockPermissions })
          }
          if (query.includes('RETURN user ORDER BY')) {
            return row({ user: { properties: {
              username: 'neo4j-user', passwordHash: 'private', passwordSalt: 'private',
            } } })
          }
          if (query.includes('RETURN role')) return row({ role: parameters.role })
          return { records: [] }
        }),
        executeWrite: jest.fn(async (callback) => callback(session)),
        close: jest.fn(async () => undefined),
      }
      return session
    }),
    verifyConnectivity: jest.fn(async () => undefined),
    close: jest.fn(async () => undefined),
  })),
}))

process.env.NEO4J_PASSWORD = 'test'

const { app, closeNeo4j } = require('../../backend/server')

describe('backend API', () => {
  beforeEach(() => {
    mockRole = 'admin'
    mockPermissions = standardPermissions
    mockAccountRoles = {
      demo: ['admin'], supervisor: ['manager'], inspector: ['auditor'],
      custom: ['editor'], mixed: ['user', 'manager'], unassigned: [],
    }
    mockGrants = {
      manager: managerPermissions,
      auditor: auditorPermissions,
      admin: standardPermissions,
      user: ['home:read', 'page2:read', 'page3:read', 'page4:read', 'page5:read', 'page6:read', 'page7:read'],
      reviewer: ['audit:read'],
    }
    mockAdminCount = 1
    mockQueries.length = 0
  })

  async function signedIn(role = 'admin', permissions = standardPermissions, username = 'demo') {
    mockRole = role
    mockPermissions = permissions
    const agent = request.agent(app)
    await agent.post('/api/login').send({ username, password: 'demo' }).expect(200)
    return agent
  }

  it.each([
    ['demo', 'admin'], ['Demo', 'admin'], ['another-admin', 'admin'],
    ['supervisor', 'manager'], ['player', 'user'], ['custom', 'editor'],
  ])('limits Blackjack for %s (%s) at login and on session reads', async (username, role) => {
    mockRole = role
    mockPermissions = mockGrants[role] ?? ['page5:read', 'page6:read']
    const expected = mockPermissions.filter(grant => grant !== 'page5:read' || username === 'demo')
    const agent = request.agent(app)
    const login = await agent.post('/api/login').send({ username, password: 'demo' }).expect(200)
    expect(login.body.permissions).toEqual(expected)
    for (const path of ['/api/session', '/api/session?check=1']) {
      const { body } = await agent.get(path).expect(200)
      expect(body.permissions).toEqual(expected)
      expect(body).not.toHaveProperty('roleGrants')
    }
    await agent.post('/api/logout').expect(204)
  })

  it('does not give demo Blackjack if the role lacks the grant', async () => {
    const agent = await signedIn('user', ['home:read'])
    const { body } = await agent.get('/api/session').expect(200)
    expect(body.permissions).toEqual(['home:read'])
    await agent.post('/api/logout').expect(204)
  })

  it('seeds exactly the standard admin catalog in V010', async () => {
    const migration = (await readMigrations()).find(({ version }) => version === 10)
    const names = [...migration.statements[0].matchAll(/'([^']+:[^']+)'/g)].map((match) => match[1])
    expect(names.sort()).toEqual(standardPermissions.filter((name) => !name.startsWith('designer:') && !name.startsWith('erd:') && !name.startsWith('sessions:') && !name.startsWith('sculpture:') && !['page4:read', 'page5:read', 'page6:read', 'page7:read'].includes(name)).sort())
    expect(names).toHaveLength(12)
  })

  it('adds sculpture persistence constraints and admin grants in V026', async () => {
    const { statements } = (await readMigrations()).find(({version}) => version === 26)
    expect(statements[0]).toContain('REQUIRE s.id IS UNIQUE')
    expect(statements[1]).toContain('REQUIRE s.nameKey IS UNIQUE')
    expect(statements[2]).toContain("MATCH (admin:Role {name: 'admin'})")
    for (const grant of ['sculpture:create','sculpture:update','sculpture:delete']) {
      expect(standardPermissions).toContain(grant)
      expect(statements[2]).toContain(grant)
    }
  })

  it('grants Sculpture Designer access to admin in V025', async () => {
    const migration = (await readMigrations()).find(({ version }) => version === 25)
    expect(standardPermissions).toContain('sculpture:read')
    expect(migration.statements[0]).toContain("MATCH (admin:Role {name: 'admin'})")
    expect(migration.statements[0]).toContain("MERGE (permission:Permission {name: 'sculpture:read'})")
    expect(migration.statements[0]).toContain('MERGE (admin)-[:GRANTS]->(permission)')
  })

  it('provisions the V011 role grants without assigning accounts', async () => {
    const migration = (await readMigrations()).find(({ version }) => version === 11)
    expect(migration.statements).toHaveLength(1)
    const [query] = migration.statements
    expect(query).not.toContain('HAS_ROLE')
    expect(query).toContain('AS migrationTarget')
    for (const name of ['manager', 'auditor']) {
      const list = query.split(`name: '${name}', grants: [`)[1].split(']')[0]
      const grants = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1])
      expect(grants).toEqual(mockGrants[name].filter((grant) => !['page4:read', 'page5:read', 'page6:read', 'page7:read'].includes(grant)))
    }
  })

  it.each([[13, 'page4:read'], [14, 'page5:read'], [15, 'page6:read'], [16, 'page7:read']])('checks migration %i grants %s', async (number, grant) => {
    const migration = (await readMigrations()).find(({ version }) => version === number)
    const [query] = migration.statements
    expect(query).toContain("role.name IN ['admin', 'manager', 'user']")
    expect(query).toContain(`MERGE (permission:Permission {name: '${grant}'})`)
    for (const role of ['admin', 'manager', 'user', 'auditor']) {
      const agent = await signedIn(role, mockGrants[role])
      const { body } = await agent.get('/api/session').expect(200)
      expect(body.permissions.includes(grant)).toBe(role !== 'auditor')
      await agent.post('/api/logout').expect(204)
    }
  })

  it('allows managers to create and maintain standard users only', async () => {
    const agent = await signedIn('manager', managerPermissions, 'supervisor')
    await agent.get('/api/users/manage').expect(200)
    await agent.get('/api/access-control').expect(403)
    await agent.get('/api/audit-log').expect(403)
    const account = { username: 'example', password: 'Example12345!' }
    await agent.post('/api/users/manage').send(account).expect(201, { username: 'example', role: 'user' })
    await agent.post('/api/users/manage').send({ ...account, role: 'manager' }).expect(403)
    await agent.patch('/api/users/manage/other').send({ role: 'user' }).expect(403)
    await agent.patch('/api/users/manage/other').send({ disabled: true, password: 'Example12345!' }).expect(200)
    for (const target of ['demo', 'supervisor', 'inspector', 'custom', 'mixed', 'unassigned']) {
      await agent.patch('/api/users/manage/' + target).send({ disabled: true }).expect(403)
    }
    await agent.patch('/api/users/manage/supervisor').send({ password: 'Example12345!' }).expect(403)
  })

  it('keeps auditors read-only even if stored grants are too broad', async () => {
    const agent = await signedIn('auditor', standardPermissions)
    const session = await agent.get('/api/session').expect(200)
    expect(session.body.permissions).toEqual(auditorPermissions)
    for (const path of ['/api/users/manage', '/api/access-control', '/api/audit-log']) {
      await agent.get(path).expect(200)
    }
    await agent.post('/api/users/manage').send({}).expect(403)
    await agent.patch('/api/users/manage/other').send({ disabled: true }).expect(403)
    await agent.delete('/api/access-control/roles/editor').expect(403)
    await agent.post('/api/access-control/roles').send({ role: 'editor' }).expect(403)
    await agent.patch('/api/access-control/roles/editor').send({ permissions: [] }).expect(403)
  })

  it('allows admins to assign both roles and blocks excess grants', async () => {
    const agent = await signedIn()
    for (const role of ['manager', 'auditor']) {
      await agent.patch('/api/users/manage/example').send({ role }).expect(200)
      await agent.post('/api/access-control/roles').send({ role }).expect(409)
      await agent.patch('/api/access-control/roles/' + role)
        .send({ permissions: [...mockGrants[role], 'users:assign-role'] }).expect(409)
      await agent.patch('/api/access-control/roles/' + role)
        .send({ permissions: mockGrants[role] }).expect(200)
    }
  })

  it('separates audit, role and user reads', async () => {
    const agent = await signedIn('reviewer', ['audit:read'])
    await agent.get('/api/audit-log').expect(200)
    await agent.get('/api/access-control').expect(403)
    await agent.get('/api/users/manage').expect(403)
    await agent.post('/api/access-control/roles').send({ role: 'test' }).expect(403)
  })

  it('checks each changed field before writing a user', async () => {
    const agent = await signedIn('operator', [...mockGrants.user, 'users:update', 'users:disable'])
    await agent.patch('/api/users/manage/other').send({ disabled: true, role: 'user' }).expect(403)
    await agent.patch('/api/users/manage/other').send({ password: 'Example12345!' }).expect(403)
    await agent.patch('/api/users/manage/other').send({ disabled: true }).expect(200)
    await agent.patch('/api/users/manage/demo').send({ disabled: true }).expect(403)
  })

  it('limits creation and role changes to authorized grants', async () => {
    const agent = await signedIn('operator', ['users:create', 'roles:manage'])
    await agent.post('/api/users/manage').send({
      username: 'operator2', password: 'Example12345!', role: 'editor',
    }).expect(403)
    await agent.post('/api/access-control/roles').send({
      role: 'editor', permissions: ['users:disable'],
    }).expect(403)
  })

  it('prevents delegated role assignment to admin and rejects revoked grants', async () => {
    const agent = await signedIn('operator', [...mockGrants.user, 'users:update', 'users:assign-role'])
    await agent.patch('/api/users/manage/other').send({ role: 'admin' }).expect(403)
    mockPermissions = []
    await agent.patch('/api/users/manage/other').send({ role: 'user' }).expect(403)
  })

  it('rejects changes to more privileged custom roles and missing roles', async () => {
    const agent = await signedIn('operator', ['roles:manage'])
    await agent.patch('/api/access-control/roles/reviewer').send({ permissions: [] }).expect(403)
    await agent.delete('/api/access-control/roles/reviewer').expect(403)
    await agent.delete('/api/access-control/roles/missing').expect(404)
    await agent.delete('/api/access-control/roles/unused').expect(204)
  })

  it('allows default account creation without granting role assignment rights', async () => {
    const agent = await signedIn('operator', [...mockGrants.user, 'users:create'])
    const user = { username: 'example', password: 'Example12345!' }
    await agent.post('/api/users/manage').send(user).expect(201)
    await agent.post('/api/users/manage').send({ ...user, role: 'admin' }).expect(403)
    await agent.patch('/api/users/manage/example').send({ disabled: true }).expect(403)
  })

  it('protects built-in roles, essential grants and the permission catalog', async () => {
    const agent = await signedIn()
    for (const role of ['admin', 'user', 'manager', 'auditor']) {
      await agent.delete('/api/access-control/roles/' + role).expect(400)
    }
    for (const grant of requiredAdminPermissions) {
      await agent.patch('/api/access-control/roles/admin').send({
        permissions: standardPermissions.filter((name) => name !== grant),
      }).expect(409)
    }
    for (const permissions of [['fake:read'], ['users:read', 'users:read']]) {
      await agent.post('/api/access-control/roles').send({ role: 'editor', permissions }).expect(400)
    }
    expect(mockQueries.some((query) => query.includes('AS granted'))).toBe(false)
  })

  it('locks before reading the target and counting active admins', async () => {
    const agent = await signedIn()
    await agent.patch('/api/users/manage/demo').send({ disabled: true }).expect(409)
    const lock = mockQueries.findIndex((query) => query.includes('SET guard._managementLock'))
    const target = mockQueries.findIndex((query) => query.includes('RETURN user.disabled'))
    const count = mockQueries.findIndex((query) => query.includes('count(DISTINCT admin)'))
    expect(lock).toBeGreaterThanOrEqual(0)
    expect(target).toBeGreaterThan(lock)
    expect(count).toBeGreaterThan(target)
    await agent.patch('/api/users/manage/demo').send({ role: 'user' }).expect(409)
    mockAdminCount = 2
    await agent.patch('/api/users/manage/demo').send({ disabled: true }).expect(200)
    await agent.get('/api/session').expect(401)
  })

  it('revokes affected sessions after a successful role edit', async () => {
    const agent = await signedIn()
    await agent.patch('/api/access-control/roles/admin')
      .send({ permissions: standardPermissions })
      .expect('X-Session-Invalidated', 'true')
      .expect(200)
    await agent.get('/api/session').expect(401)
  })

  afterAll(async () => {
    await closeNeo4j()
  })

  describe('migration provisioning', () => {
    const originalEnvironment = {
      MIGRATION_USERNAME: process.env.MIGRATION_USERNAME,
      MIGRATION_PASSWORD: process.env.MIGRATION_PASSWORD,
      MIGRATION_ROLE: process.env.MIGRATION_ROLE,
    }

    afterEach(() => {
      for (const [key, value] of Object.entries(originalEnvironment)) {
        if (value === undefined) {
          delete process.env[key]
        } else {
          process.env[key] = value
        }
      }
    })

    it('renders provisioned credentials without exposing the plaintext password', () => {
      process.env.MIGRATION_USERNAME = 'provisioned-admin'
      process.env.MIGRATION_PASSWORD = 'Strong-password-2026!'
      process.env.MIGRATION_ROLE = 'admin'

      const rendered = getMigrationVariables(
        "SET user.username = '{{PROVISIONED_USERNAME}}', user.passwordHash = '{{PROVISIONED_PASSWORD_HASH}}'",
      )

      expect(rendered).toContain("user.username = 'provisioned-admin'")
      expect(rendered).not.toContain('secret-password')
      expect(rendered).toMatch(/passwordHash = '[a-f0-9]{128}'/)
    })

    it('allows password reset variables without requiring a role', () => {
      process.env.MIGRATION_USERNAME = 'provisioned-admin'
      process.env.MIGRATION_PASSWORD = 'Strong-password-2026!'
      delete process.env.MIGRATION_ROLE

      const rendered = getMigrationVariables(
        "SET user.passwordHash = '{{PROVISIONED_PASSWORD_HASH}}'",
      )

      expect(rendered).toMatch(/passwordHash = '[a-f0-9]{128}'/)
    })
  })

  it('authenticates with the demo credentials and returns a session cookie', async () => {
    const response = await request(app)
      .post('/api/login')
      .send({ username: 'demo', password: 'demo' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      username: 'demo',
      role: 'admin',
      permissions: mockPermissions,
    })

    expect(response.headers['set-cookie'][0]).toContain(
      'from_the_top_session=',
    )
  })

  it('rejects unknown users and incorrect passwords', async () => {
    expect(
      (
        await request(app)
          .post('/api/login')
          .send({ username: 'missing', password: 'demo' })
      ).status,
    ).toBe(401)
    expect(
      (
        await request(app)
          .post('/api/login')
          .send({ username: 'demo', password: 'wrong' })
      ).status,
    ).toBe(401)
  })

  it('reports readiness when Neo4j is available', async () => {
    const response = await request(app).get('/api/health/ready')

    expect(response.status).toBe(503)
    expect(response.body).toEqual({
      status: 'not_ready',
      neo4j: 'ready',
      postgres: 'unavailable',
    })
  })

  it('protects the directory and excludes credential fields', async () => {
    const unauthenticated = await request(app).get('/api/users')
    expect(unauthenticated.status).toBe(401)

    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.get('/api/users')
    expect(response.status).toBe(200)
    expect(response.body).toEqual([{ username: 'neo4j-user' }])
  })

  it('protects the hello endpoint', async () => {
    expect((await request(app).get('/api/hello')).status).toBe(401)

    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.get('/api/hello')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ message: 'Hello World!' })
  })

  it('returns access control data to admins', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.get('/api/access-control')
    expect(response.status).toBe(200)
    expect(response.body).toEqual([
      {
        role: 'admin',
        permissions: mockPermissions,
      },
    ])
  })

  it('allows admins to create roles', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.post('/api/access-control/roles').send({
      role: 'reports',
      permissions: ['audit:read'],
    })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({
      role: 'reports',
      permissions: ['audit:read'],
    })
  })

  it('protects the admin role from losing required permissions', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent
      .patch('/api/access-control/roles/admin')
      .send({ permissions: ['users:read'] })

    expect(response.status).toBe(409)
  })

  it('returns persisted audit events to access-control readers', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.get('/api/audit-log')
    expect(response.status).toBe(200)
    expect(Array.isArray(response.body)).toBe(true)
  })

  it('returns managed users to admins', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.get('/api/users/manage')
    expect(response.status).toBe(200)
    expect(response.body).toEqual([
      { username: 'demo', roles: ['admin'], disabled: false },
    ])
  })

  it('allows admins with the management permission to create users', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.post('/api/users/manage').send({
      username: 'new-user',
      password: 'A-strong-password-2026!',
      role: 'user',
    })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ username: 'new-user', role: 'user' })
  })

  it('rejects invalid managed-user input', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const response = await agent.post('/api/users/manage').send({
      username: 'x',
      password: 'short',
      role: 'invalid',
    })

    expect(response.status).toBe(400)
  })

  it('reserves session permissions for admin and provisions them through V012', async () => {
    const migration = (await readMigrations()).find(({ version }) => version === 12)
    expect(migration.statements[0]).toContain("MATCH (admin:Role {name: 'admin'})")
    expect(migration.statements[0]).toContain("['sessions:read', 'sessions:revoke']")
    await request(app).get('/api/sessions').expect(401)
    const operator = await signedIn('operator', standardPermissions)
    await operator.get('/api/sessions').expect(403)
    await operator.delete('/api/sessions/user/demo').expect(403)
    await operator.delete('/api/sessions/invalid').expect(403)
    const admin = await signedIn()
    await admin.post('/api/access-control/roles')
      .send({ role: 'delegated', permissions: ['sessions:revoke'] }).expect(403)
    await admin.delete('/api/sessions/invalid').expect(400)
    await admin.delete('/api/sessions/user/x').expect(400)
  })

  it('revokes one session without exposing cookies or invalidating the other', async () => {
    const first = await signedIn()
    const second = await signedIn()
    const firstList = await first.get('/api/sessions').expect(200)
    const current = firstList.body.find((row) => row.current)
    expect(current).toEqual({
      username: 'demo', role: 'admin', reference: expect.any(String), current: true,
      loggedInAt: expect.any(Number), expiresAt: expect.any(Number),
    })
    expect(current.expiresAt).toBeGreaterThan(current.loggedInAt)
    const cookie = firstList.headers['set-cookie'][0].split(';')[0].split('=')[1]
    expect(JSON.stringify(firstList.body)).not.toContain(cookie)
    const path = '/api/sessions/' + current.reference
    await second.delete(path).expect(200, { current: false, revokedCount: 1 })
    await second.delete(path).expect(404)
    await first.get('/api/session').expect(401)
    const events = await second.get('/api/audit-log?type=session_revoked').expect(200)
    expect(events.body[0]).toMatchObject({
      actor_username: 'demo', target_username: 'demo', metadata: { revokedCount: 1 },
    })
    expect(JSON.stringify(events.body)).not.toContain(current.reference)
    expect(JSON.stringify(events.body)).not.toContain(cookie)
    const result = await second.delete('/api/sessions/user/demo').expect(200)
    expect(result.body.current).toBe(true)
    expect(result.body.revokedCount).toBeGreaterThan(0)
    await second.get('/api/session').expect(401)
  })

  it('renews on activity and can revoke the current session by reference', async () => {
    const agent = await signedIn()
    const start = Date.now()
    const clock = jest.spyOn(Date, 'now').mockReturnValue(start + 14 * 60_000)
    try {
      await agent.get('/api/session').expect(200)
      clock.mockReturnValue(start + 16 * 60_000)
      const list = await agent.get('/api/sessions').expect(200)
      const current = list.body.find((row) => row.current)
      await agent.delete('/api/sessions/' + current.reference).expect(200, { current: true, revokedCount: 1 })
      await agent.get('/api/session').expect(401)
    } finally {
      clock.mockRestore()
    }
  })

  it('expires idle sessions even when a passive status check runs', async () => {
    const agent = await signedIn()
    const start = Date.now()
    const clock = jest.spyOn(Date, 'now').mockReturnValue(start + 14 * 60_000)
    try {
      const status = await agent.get('/api/session?check=1').expect(200)
      expect(status.headers['set-cookie']).toBeUndefined()
      expect(Number(status.headers['x-session-expires-at'])).toBeLessThanOrEqual(start + 15 * 60_000)
      clock.mockReturnValue(start + 16 * 60_000)
      await agent.get('/api/session?check=1').expect(401)
    } finally {
      clock.mockRestore()
    }
  })

  it('records safe account changes and supports combined audit filters', async () => {
    const agent = await signedIn()
    const password = 'Private12345!'
    await agent.patch('/api/users/manage/example').send({
      role: 'auditor', disabled: true, password,
    }).expect(200)
    const response = await agent.get('/api/audit-log').query({
      type: 'user_updated', search: 'EXAMPLE', from: new Date(Date.now() - 60000).toISOString(),
      until: new Date(Date.now() + 60000).toISOString(),
    }).expect(200)
    expect(response.body[0]).toMatchObject({
      actor_username: 'demo', target_username: 'example', ip_address: expect.any(String),
      metadata: {
        previousRoles: ['user'], newRoles: ['auditor'], previousDisabled: false,
        disabled: true, changedPassword: true,
      },
    })
    expect(JSON.stringify(response.body)).not.toContain(password)
    await agent.get('/api/audit-log?from=bad').expect(400)
    await agent.get('/api/audit-log?type=bad%20type').expect(400)
    await agent.get('/api/audit-log?search=no_such_account').expect(200, [])
  })

  it('logs permission changes and logout without recording credentials', async () => {
    const agent = await signedIn()
    await agent.patch('/api/access-control/roles/reviewer').send({ permissions: ['users:read'] }).expect(200)
    const response = await agent.get('/api/audit-log?type=role_updated&search=reviewer').expect(200)
    expect(response.body[0].metadata).toMatchObject({
      added: ['users:read'], removed: ['audit:read'], role: 'reviewer',
    })
    await agent.post('/api/logout').expect(204)
    const reader = await signedIn('auditor', auditorPermissions)
    const logouts = await reader.get('/api/audit-log?type=logout').expect(200)
    expect(logouts.body[0].actor_username).toBe('demo')
  })

  it('expires inactive sessions', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const currentTime = Date.now()
    jest.spyOn(Date, 'now').mockReturnValue(currentTime + 15 * 60_000 + 1)
    try {
      expect((await agent.get('/api/session')).status).toBe(401)
    } finally {
      Date.now.mockRestore()
    }
  })

  it('logs out and invalidates the session', async () => {
    const agent = request.agent(app)
    await agent.post('/api/login').send({
      username: 'demo',
      password: 'demo',
    })

    const sessionResponse = await agent.get('/api/session')
    expect(sessionResponse.status).toBe(200)
    expect(sessionResponse.body).toEqual({
      username: 'demo',
      role: 'admin',
      permissions: mockPermissions,
    })
    expect(sessionResponse.headers['set-cookie'][0]).toContain('Max-Age=900')
    expect((await agent.post('/api/logout')).status).toBe(204)
    expect((await agent.get('/api/session')).status).toBe(401)
  })

  it('rejects malformed session cookies without throwing', async () => {
    const response = await request(app)
      .get('/api/session')
      .set('Cookie', 'from_the_top_session=%invalid')

    expect(response.status).toBe(401)
  })

  it('throttles repeated invalid login attempts', async () => {
    const agent = request.agent(app)

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(
        (
          await agent.post('/api/login').send({
            username: 'throttle-test',
            password: 'invalid',
          })
        ).status,
      ).toBe(401)
    }

    const response = await agent.post('/api/login').send({
      username: 'throttle-test',
      password: 'invalid',
    })

    expect(response.status).toBe(429)
    expect(response.headers['retry-after']).toBe('900')
  })
})
