const request = require('supertest')
const { getMigrationVariables } = require('../../backend/migrate')

jest.mock('neo4j-driver', () => ({
  auth: {
    basic: jest.fn(() => ({ username: 'neo4j', password: 'test' })),
  },
  driver: jest.fn(() => ({
    session: jest.fn(() => {
      const session = {
        run: jest.fn(async (query, parameters = {}) => {
        if (query.includes('user.username AS username')) {
          return {
            records: [
              {
                get: jest.fn((key) =>
                  key === 'username' ? 'demo' : ['admin'],
                ),
              },
            ],
          }
        }

        if (query.includes('HAS_ROLE')) {
          if (parameters.username === 'missing') {
            return { records: [] }
          }

          return {
            records: [
              {
                get: jest.fn((key) =>
                  key === 'passwordHash'
                    ? 'eaeb9de14fdf8fbe76b0f5162b75e43d173bbffaa7f944f4835faa7652bd4c569924caf3fe088b73b5f22e617e8ac1a49ab779bfef1b06dc77374b5ae74514cd'
                    : key === 'passwordSalt'
                      ? 'aa74a994b49d3cabd60d85b68cf9ffec'
                      : key === 'role'
                        ? 'admin'
                        : ['users:read', 'users:manage', 'access-control:read', 'access-control:manage'],
                ),
              },
            ],
          }
        }

        if (query.includes('Role)-[:GRANTS')) {
          return {
            records: [
              {
                get: jest.fn((key) =>
                  key === 'role'
                    ? 'admin'
                    : ['users:read', 'users:manage', 'access-control:read', 'access-control:manage'],
                ),
              },
            ],
          }
        }

        return {
          records: [
            {
              get: jest.fn(() => ({
                properties: { username: 'neo4j-user' },
              })),
            },
          ],
        }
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
      permissions: ['users:read', 'users:manage', 'access-control:read', 'access-control:manage'],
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

  it('protects the Neo4j users endpoint', async () => {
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
        permissions: ['users:read', 'users:manage', 'access-control:read', 'access-control:manage'],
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
      permissions: ['reports:read'],
    })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({
      role: 'reports',
      permissions: ['reports:read'],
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
      permissions: ['users:read', 'users:manage', 'access-control:read', 'access-control:manage'],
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
