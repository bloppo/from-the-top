import type { GeneratedFile, Resource } from './types'

const security = /* language=TEXT */ `import type { Request, RequestHandler } from 'express'

export type Authorize = (req: Request, permission: string) =>
  Promise<'allow' | 'anonymous' | 'deny'>

// Replace this function with authentication and permission checks before deployment.
export const authorize: Authorize = async () => 'anonymous'

export function protect(check: Authorize, permission: string): RequestHandler {
  return async (req, res, next) => {
    const result = await check(req, permission)
    if (result === 'allow') return next()
    res.sendStatus(result === 'anonymous' ? 401 : 403)
  }
}
`

const validation = /* language=TEXT */ `type Field = {
  name: string; type: string; required: boolean; fallback?: string
  target?: string; values?: string[]
}
export const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i

function date(value: unknown, time: boolean) {
  if (typeof value !== 'string') return false
  const day = value.slice(0, 10)
  return /^\\d{4}-\\d{2}-\\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().startsWith(day) &&
    (time ? value[10] === 'T' && Number.isFinite(Date.parse(value)) : value.length === 10)
}

function valid(field: Field, v: unknown) {
  switch (field.type) {
    case 'String': return typeof v === 'string'
    case 'UUID': return typeof v === 'string' && uuid.test(v)
    case 'Boolean': return typeof v === 'boolean'
    case 'Integer': return Number.isSafeInteger(v)
    case 'Decimal': return Number.isFinite(v)
    case 'Date': return date(v, false)
    case 'DateTime': return date(v, true)
    case 'Enum': return typeof v === 'string' && field.values?.includes(v)
    default: return false
  }
}

export function parse(name: string, body: unknown, depth = 0): Record<string, unknown> | null {
  const fields = schemas.get(name)
  if (!fields || depth > 32 || !body || typeof body !== 'object' || Array.isArray(body)) return null
  if (Object.keys(body).some(key => !fields.some(f => f.name === key))) return null
  const data: Record<string, unknown> = {}
  for (const f of fields) {
    let value = Object.hasOwn(body, f.name) ? (body as Record<string, unknown>)[f.name] : undefined
    if (value === undefined && f.fallback !== undefined) {
      value = f.type === 'Boolean' ? f.fallback === 'true' :
        ['Integer', 'Decimal'].includes(f.type) ? Number(f.fallback) : f.fallback
    }
    if (value === undefined && !f.required) continue
    if (f.type === 'Custom' && f.target) {
      value = parse(f.target, value, depth + 1)
      if (!value) return null
    } else if (!valid(f, value)) return null
    data[f.name] = value
  }
  return data
}
`

const routes = /* language=TEXT */ `import { Router } from 'express'
import type { Repository } from '../../infrastructure/repositories/Repository.js'
import { parse, uuid } from '../validation/payload.js'
import { protect, type Authorize } from '../middleware/authorize.js'

export function resource(name: string, repo: Repository, check: Authorize) {
  const router = Router()
  const permit = (action: string) => protect(check, name + ':' + action)
  router.get('/', permit('read'), async (_req, res) => { res.json(await repo.list()) })
  router.get('/:id', permit('read'), async (req, res) => {
    if (typeof req.params.id !== 'string' || !uuid.test(req.params.id)) return res.sendStatus(400)
    const item = await repo.find(req.params.id)
    if (!item) return res.sendStatus(404)
    res.json(item)
  })
  router.post('/', permit('create'), async (req, res) => {
    const data = parse(name, req.body)
    if (!data) return res.sendStatus(400)
    res.status(201).json(await repo.create(data))
  })
  router.put('/:id', permit('update'), async (req, res) => {
    const data = parse(name, req.body)
    if (!data || typeof req.params.id !== 'string' || !uuid.test(req.params.id)) return res.sendStatus(400)
    const item = await repo.replace(req.params.id, data)
    if (!item) return res.sendStatus(404)
    res.json(item)
  })
  router.delete('/:id', permit('delete'), async (req, res) => {
    if (typeof req.params.id !== 'string' || !uuid.test(req.params.id)) return res.sendStatus(400)
    res.sendStatus(await repo.remove(req.params.id) ? 204 : 404)
  })
  return router
}
`

const server = /* language=TEXT */ `import { createApp } from './app.js'
import { connect } from './infrastructure/database/connection.js'
import { authorize } from './api/middleware/authorize.js'

const connection = connect()
const server = createApp(connection.db, authorize).listen(Number(process.env.PORT || 3000), '127.0.0.1')
const stop = () => server.close(() => { void connection.close() })
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
`

export function apiFiles(resources: Resource[]): GeneratedFile[] {
  const roots = resources.filter(r => r.kind === 'root')
  const commands = resources.filter(r => r.kind === 'command')
  const schemas = resources.map(r => [r.name, r.fields.map(({ name, type, required, fallback, target, values }) =>
    ({ name, type, required, fallback, target, values }))])
  const app = /* language=TEXT */ `import express, { type ErrorRequestHandler } from 'express'
import type { Database } from './infrastructure/database/connection.js'
import { authorize, protect, type Authorize } from './api/middleware/authorize.js'
import { resource } from './api/routes/resource.js'
import { parse } from './api/validation/payload.js'
${roots.map(r => "import { " + r.name + "Repository } from './infrastructure/repositories/" + r.name + "Repository.js'").join('\n')}

export function createApp(db: Database, check: Authorize = authorize) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))
${roots.map(r => "  app.use('" + r.route + "', resource('" + r.name + "', new " + r.name + "Repository(db), check))").join('\n')}
${commands.map(c => /* language=TEXT */ `  app.post('${c.route}', protect(check, '${c.name}:execute'), (req, res) => {
    const input = parse('${c.name}', req.body ?? {})
    if (!input) return res.sendStatus(400)
    // TODO: Construct the command and invoke its application handler.
    res.status(501).json({ error: '${c.name} is not implemented' })
  })`).join('\n')}
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') return res.sendStatus(400)
    if (err?.type === 'entity.too.large') return res.sendStatus(413)
    if (err?.code === 'Neo.ClientError.Schema.ConstraintValidationFailed') return res.sendStatus(409)
    res.sendStatus(500)
  }
  app.use(errors)
  return app
}
`
  return [
    { path: 'app.ts', content: app }, { path: 'server.ts', content: server },
    { path: 'api/routes/resource.ts', content: routes },
    { path: 'api/middleware/authorize.ts', content: security },
    { path: 'api/validation/payload.ts', content: validation +
      '\nconst schemas = new Map<string, Field[]>(' + JSON.stringify(schemas, null, 2) + ')\n' },
  ]
}
