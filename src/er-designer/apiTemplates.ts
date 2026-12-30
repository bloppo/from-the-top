function genericAlias(name: string, definition: string) {
  return 'type ' + name + '<H> = ' + definition
}

const requestTypes = [
  'type RequestLike = {',
  '  body?: unknown',
  '  params: Record<string, unknown>',
  '  query: Record<string, unknown>',
  '}',
  'type ResponseLike = {',
  '  status(code: number): ResponseLike',
  '  json(data: unknown): unknown',
  '  end(): unknown',
  '}',
  'type Controller = (req: RequestLike, res: ResponseLike) => Promise<void>',
  genericAlias('Route', '(path: string, authenticate: H, authorize: H, handler: Controller) => unknown'),
  genericAlias('Router', '{ get: Route<H>, post: Route<H>, patch: Route<H>, delete: Route<H> }'),
  genericAlias('Access', '{'),
  '  requireAuthentication: H',
  '  requirePermission: (permission: string) => H',
  '  createFields?: readonly string[]',
  '  updateFields?: readonly string[]',
  '}',
].join('\n')

export const apiTemplate = `${requestTypes}

function controller(status: number, run: (req: RequestLike) => Promise<unknown>): Controller {
  return async (req, res) => {
    try {
      const result = await run(req)
      if (result === null || result === false) res.status(404).json({ error: 'Record not found.' })
      else if (status === 204) res.status(204).end()
      else res.status(status).json(result)
    } catch (error) {
      const code = (error as { code?: string } | null)?.code
      if (error instanceof InvalidInput) res.status(400).json({ error: error.message })
      else if (code === '23505' || code === '23503') res.status(409).json({ error: 'Record conflict.' })
      else if (code?.startsWith('22') || code === '23502' || code === '23514') res.status(400).json({ error: 'Invalid field value.' })
      else res.status(500).json({ error: 'Request failed.' })
    }
  }
}`
