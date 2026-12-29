const { randomUUID } = require('node:crypto')

const kinds = {
  project: { label: 'DDDProject' },
  domain: { label: 'DDDDomain', parent: 'DDDProject', relationship: 'HAS_DOMAIN' },
  context: { label: 'DDDBoundedContext', parent: 'DDDDomain', relationship: 'HAS_CONTEXT' },
}
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const projection = 'm { .id, .kind, .parentId, .name, .description, .classification, .responsibilities, .createdAt, .updatedAt } AS model'

class ModelError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function fields(body, kind) {
  function text(key, max) {
    const value = body?.[key] ?? ''
    if (typeof value !== 'string' || value.trim().length > max) {
      throw new ModelError(400, 'Invalid ' + key + '. Maximum length is ' + max + '.')
    }
    return value.trim()
  }
  const name = text('name', 100)
  if (!name) throw new ModelError(400, 'Enter a name.')
  const data = {
    name, nameKey: name.normalize('NFKC').toLowerCase(),
    description: text('description', 4000), updatedAt: new Date().toISOString(),
  }
  if (kind === 'domain') {
    if (!['Core', 'Supporting', 'Generic'].includes(body.classification)) {
      throw new ModelError(400, 'Choose a valid domain type.')
    }
    data.classification = body.classification
  }
  if (kind === 'context') data.responsibilities = text('responsibilities', 4000)
  return data
}

async function create(tx, body) {
  const kind = body?.kind
  if (typeof kind !== 'string' || !Object.hasOwn(kinds, kind)) throw new ModelError(400, 'Invalid model type.')
  const { label, parent, relationship } = kinds[kind]
  const parentId = body.parentId ?? ''
  if (typeof parentId !== 'string' || (parent ? !idPattern.test(parentId) : parentId !== '')) {
    throw new ModelError(400, 'Invalid parent.')
  }
  const data = fields(body, kind)
  // Only fixed labels and relationship types from kinds enter the query text.
  const match = parent ? `MATCH (p:DDDModel:${parent} {id: $parentId})
    SET p._lock = true REMOVE p._lock` : ''
  const link = parent ? `CREATE (p)-[:${relationship}]->(m)` : ''
  const { records } = await tx.run(
    `${match}
     CREATE (m:DDDModel:${label}) SET m = $model
     ${link}
     RETURN ${projection}`,
    { parentId, model: { id: randomUUID(), kind, parentId, ...data, createdAt: data.updatedAt } },
  )
  if (!records.length) throw new ModelError(404, 'Parent no longer exists.')
  return records[0].get('model')
}

async function change(tx, id, body, deleting) {
  if (!idPattern.test(id)) throw new ModelError(400, 'Invalid model ID.')
  const current = await tx.run(
    `MATCH (m:DDDModel {id: $id})
     SET m._lock = true REMOVE m._lock
     RETURN ${projection}, EXISTS { MATCH (m)-[:HAS_DOMAIN|HAS_CONTEXT]->() } AS hasChildren`,
    { id },
  )
  const record = current.records[0]
  if (!record) throw new ModelError(404, 'Model no longer exists.')
  const model = record.get('model')
  if (deleting) {
    if (record.get('hasChildren')) throw new ModelError(409, 'Remove the child records first.')
    await tx.run(
      `MATCH (m:DDDModel {id: $id})
       OPTIONAL MATCH (:DDDModel)-[link:HAS_DOMAIN|HAS_CONTEXT]->(m)
       DELETE link, m`, { id },
    )
    return model
  }
  const { records } = await tx.run(
    `MATCH (m:DDDModel {id: $id}) SET m += $fields RETURN ${projection}`,
    { id, fields: fields(body, model.kind) },
  )
  return records[0].get('model')
}

module.exports = function registerDomainDesigner(app, services) {
  const { requireAuthentication, requirePermission, runNeo4jQuery, runNeo4jTransaction, auditLog } = services
  const path = '/api/domain-designer'
  app.use(path, requireAuthentication, requirePermission('designer:read'))

  app.get(path, async (_req, res) => {
    try {
      const records = await runNeo4jQuery(`MATCH (m:DDDModel) RETURN ${projection} ORDER BY m.nameKey`)
      res.json(records.map(record => record.get('model')))
    } catch {
      res.status(503).json({ error: 'Unable to load Domain Designer.' })
    }
  })

  function write(action) {
    return async (req, res) => {
      try {
        const model = await runNeo4jTransaction(tx => action === 'create'
          ? create(tx, req.body)
          : change(tx, req.params.id, req.body, action === 'delete'))
        await auditLog(req, 'designer_' + action + 'd', { modelId: model.id, modelKind: model.kind })
        if (action === 'delete') return res.status(204).end()
        res.status(action === 'create' ? 201 : 200).json(model)
      } catch (error) {
        if (error instanceof ModelError) return res.status(error.status).json({ error: error.message })
        if (error.code === 'Neo.ClientError.Schema.ConstraintValidationFailed') {
          return res.status(409).json({ error: 'That name is already in use here.' })
        }
        res.status(503).json({ error: 'Unable to save the change. Please try again.' })
      }
    }
  }

  app.post(path, requirePermission('designer:create'), write('create'))
  app.put(path + '/:id', requirePermission('designer:update'), write('update'))
  app.delete(path + '/:id', requirePermission('designer:delete'), write('delete'))
}
