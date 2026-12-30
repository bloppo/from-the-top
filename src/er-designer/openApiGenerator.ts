import type { Model, Column } from './types'
import type { GeneratedFile } from './codeGenerationTypes'
import { apiSpecs, type Endpoint } from './apiGenerator'
import { fieldRule } from './validationGenerator'

function schema(column: Column, input: boolean, path = false) {
  const rule = fieldRule(column)
  const kind = ['number', 'integer', 'boolean'].includes(rule.kind) ? rule.kind : 'string'
  const description = [column.name, column.dataType, column.description, column.businessDefinition].filter(Boolean).join(' · ')
  if (rule.kind === 'unsupported') return { description }
  if (rule.kind === 'json') return { description, ...(!rule.nullable && input ? { not: { type: 'null' } } : {}) }
  return {
    description, type: rule.nullable && !path ? [kind, 'null'] : kind,
    minimum: rule.minimum, maximum: rule.maximum, maxLength: rule.maxLength,
    pattern: input ? rule.pattern : undefined,
    format: rule.kind === 'uuid' || rule.kind === 'date' ? rule.kind : undefined,
  }
}

function objectSchema(columns: Column[], mode: 'Row' | 'Create' | 'Update') {
  const fields = columns.filter(c => mode === 'Row' || (fieldRule(c).kind !== 'unsupported' && (mode !== 'Update' || !c.primary)))
  return {
    type: 'object', additionalProperties: false,
    properties: Object.fromEntries(fields.map(c => [c.name, schema(c, mode !== 'Row')])),
    required: fields.filter(c => mode === 'Row' || (mode === 'Create' && fieldRule(c).required)).map(c => c.name),
    minProperties: mode === 'Update' ? 1 : undefined,
  }
}

const json = (schema: object) => ({ 'application/json': { schema } })
const ref = (name: string) => ({ $ref: '#/components/schemas/' + name })

function operation(route: Endpoint, name: string, fields: string[]) {
  const list = route.method === 'findAll' || route.method.startsWith('findBy') && route.method !== 'findById'
  const parameters: object[] = route.params.map(p => ({
    name: p.name, in: 'path', required: true, schema: schema(p.column, true, true),
  }))
  if (list) parameters.push(
    { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 1000, default: 50 } },
    { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
  )
  if (route.method === 'findAll' && fields.length) parameters.push(
    { name: 'filter', in: 'query', description: 'Exact match field. Supply value with filter.', schema: { type: 'string', enum: fields } },
    { name: 'value', in: 'query', schema: { type: 'string' } },
    { name: 'sort', in: 'query', schema: { type: 'string', enum: fields } },
    { name: 'direction', in: 'query', description: 'Requires sort.', schema: { type: 'string', enum: ['asc','desc'] } },
  )
  const body = route.verb === 'post' ? 'Create' : route.verb === 'patch' ? 'Update' : ''
  const row = ref(name + 'Row')
  const errors = { 400: 'Invalid request', 401: 'Unauthenticated', 403: 'Forbidden', 404: 'Not found', 409: 'Conflict', 500: 'Request failed' }
  return {
    operationId: name + '_' + route.method, 'x-permission': route.permission, parameters,
    requestBody: body ? { required: true, content: json(ref(body + name)) } : undefined,
    responses: {
      [route.status]: route.status === 204 ? { description: 'Deleted' } :
        { description: route.status === 201 ? 'Created' : 'Success', content: json(list ? { type: 'array', items: row } : row) },
      ...Object.fromEntries(Object.entries(errors).map(([code, description]) => [code, { description, content: json(ref('Error')) }])),
    },
  }
}

export function generateOpenAPI(model: Model): GeneratedFile[] {
  return apiSpecs(model).map(({ repository, routes, table, warnings }) => {
    const name = repository.typeName
    const fields = table.columns.filter(c => !['json','unsupported'].includes(fieldRule(c).kind)).map(c => c.name)
    const paths: Record<string, Record<string, unknown>> = {}
    for (const route of routes) {
      const path = route.path.replace(/:(\w+)/g, '{$1}')
      paths[path] ??= {}
      paths[path][route.verb] = operation(route, name, fields)
    }
    const doc = {
      openapi: '3.1.0',
      info: { title: model.name + ' · ' + table.name, version: String(model.revision), description: table.description },
      security: [{ session: [] }], paths,
      components: {
        securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'from_the_top_session' } },
        schemas: {
          [name + 'Row']: objectSchema(table.columns, 'Row'),
          ['Create' + name]: objectSchema(table.columns, 'Create'),
          ['Update' + name]: objectSchema(table.columns, 'Update'),
          Error: { type: 'object', properties: { error: { type: 'string' } }, required: ['error'] },
        },
      },
    }
    return { ...repository, warnings, filename: name + '.openapi.json', content: routes.length ? JSON.stringify(doc, null, 2) + '\n' : '' }
  })
}
