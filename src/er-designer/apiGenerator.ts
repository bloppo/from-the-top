import type { Column, Model, Table } from './types'
import type { GeneratedFile } from './codeGenerationTypes'
import { foreignLookups, generateRepositories } from './repositoryGenerator'
import { apiTemplate } from './apiTemplates'
import { fieldRule, validationTemplate } from './validationGenerator'

export type Endpoint = {
  verb: 'get' | 'post' | 'patch' | 'delete'
  path: string
  permission: string
  method: string
  status: number
  params: { name: string, column: Column }[]
  call: string
}

function slug(name: string) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

export function apiSpecs(model: Model) {
  return generateRepositories(model).map((repository, i) => {
    const table = model.tables[i]
    const resource = slug(repository.typeName)
    const path = '/api/' + resource
    const warnings = [...repository.warnings]
    const routes: Endpoint[] = []
    const keys = table.columns.filter(c => c.primary)
    const supported = (c: Column) => !['json', 'unsupported'].includes(fieldRule(c).kind)
    const permission = (action: string) => resource + ':' + action
    if (repository.content) {
      routes.push({ verb: 'get', path, method: 'findAll', permission: permission('read'), status: 200, params: [],
        call: 'repo.findAll(...pagination(req.query, true), options(req.query))' })
      const unsupported = table.columns.filter(c => fieldRule(c).kind === 'unsupported')
      if (unsupported.length) warnings.push('Unsupported fields cannot be written or used in filters.')
      if (!unsupported.some(c => fieldRule(c).required)) {
        routes.push({ verb: 'post', path, method: 'create', permission: permission('create'), status: 201, params: [],
          call: "repo.create(body(req.body, false, access.createFields) as unknown as Parameters<Repository['create']>[0])" })
      } else warnings.push('Create omitted because a required field has an unsupported type.')
      if (keys.length && keys.every(supported)) addKeyRoutes(routes, table, keys, path, permission)
      else if (keys.length) warnings.push('Unsupported path key type. Key operations omitted.')
      const used = new Set<string>()
      for (const { column, suffix } of foreignLookups(model, table)) {
        if (!supported(column)) {
          warnings.push('Lookup omitted for ' + column.name + ' because its type cannot be used in a path.')
          continue
        }
        const base = slug(suffix).replace(/-id$/, '')
        let segment = base
        let n = 2
        while (used.has(segment)) segment = base + '-' + n++
        used.add(segment)
        const method = 'findBy' + suffix
        routes.push({ verb: 'get', path: path + '/by-' + segment + '/:id', method, permission: permission('read'),
          params: [{ name: 'id', column }], status: 200,
          call: `repo.${method}(parameter(${JSON.stringify(column.name)}, req.params.id) as Parameters<Repository['${method}']>[0], ...pagination(req.query))` })
      }
    }
    return { repository, routes, table, warnings }
  })
}

export type ApiSpec = ReturnType<typeof apiSpecs>[number]

function addKeyRoutes(routes: Endpoint[], table: Table, keys: Column[], root: string, permission: (s: string) => string) {
  const single = keys.length === 1
  const params = keys.map((column, i) => ({ name: single ? 'id' : 'key' + (i + 1), column }))
  const path = root + (single ? '' : '/key') + params.map(p => '/:' + p.name).join('')
  const values = params.map(p => {
    const field = JSON.stringify(p.column.name)
    const value = `parameter(${field}, req.params.${p.name})`
    return single ? value : `[${field}]: ${value}`
  })
  const key = (single ? values[0] : '{ ' + values.join(', ') + ' }') + " as Parameters<Repository['findById']>[0]"
  routes.push({ verb: 'get', path, params, permission: permission('read'), method: 'findById', status: 200, call: `repo.findById(${key})` })
  if (table.columns.some(c => !c.primary && fieldRule(c).kind !== 'unsupported')) {
    routes.push({ verb: 'patch', path, params, permission: permission('update'), method: 'update', status: 200,
      call: `repo.update(${key}, body(req.body, true, access.updateFields) as unknown as Parameters<Repository['update']>[1])` })
  }
  routes.push({ verb: 'delete', path, params, permission: permission('delete'), method: 'delete', status: 204, call: `repo.delete(${key})` })
}

export function generateAPIs(model: Model): GeneratedFile[] {
  return apiSpecs(model).map(({ repository, routes, table, warnings }) => {
    const name = repository.typeName
    const methods = routes.map(r => JSON.stringify(r.method)).join(' | ')
    const handlers = routes.map(r =>
      `  router.${r.verb}(${JSON.stringify(r.path)}, access.requireAuthentication, access.requirePermission(${JSON.stringify(r.permission)}),\n    controller(${r.status}, req => ${r.call}))`)
    const content = routes.length ? [
      `import type { ${name}Repository } from './${name}.repository.js'\n\ntype Repository = Pick<${name}Repository, ${methods}>`,
      apiTemplate, validationTemplate(table.columns),
      `export function register${name}Api<H>(router: Router<H>, repo: Repository, access: Access<H>) {\n${handlers.join('\n')}\n}\n`,
    ].join('\n\n') : ''
    return { ...repository, filename: name + '.api.ts', content, warnings }
  })
}
