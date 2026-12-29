const { randomUUID } = require('node:crypto')

const kinds = {
  project: { label: 'DDDProject' },
  domain: { label: 'DDDDomain', parent: 'DDDProject', relationship: 'HAS_DOMAIN' },
  context: { label: 'DDDBoundedContext', parent: 'DDDDomain', relationship: 'HAS_CONTEXT' },
  aggregate: { label: 'DDDAggregate', parent: 'DDDBoundedContext', relationship: 'HAS_AGGREGATE' },
  entity: { label: 'DDDEntity', parent: 'DDDAggregate', relationship: 'HAS_ENTITY' },
  valueObject: { label: 'DDDValueObject', parent: 'DDDBoundedContext', relationship: 'HAS_VALUE_OBJECT' },
  command: { label: 'DDDCommand', parent: 'DDDAggregate', relationship: 'HAS_COMMAND' },
  rule: { label: 'DDDRule', parent: 'DDDAggregate', relationship: 'HAS_RULE' },
  behavior: { label: 'DDDBehavior', parent: 'DDDAggregate', relationship: 'HAS_BEHAVIOR' },
  event: { label: 'DDDEvent', parent: 'DDDAggregate', relationship: 'HAS_EVENT' },
  parameter: { label: 'DDDParameter', parent: 'DDDModel', relationship: 'HAS_PARAMETER' },
  attribute: { label: 'DDDAttribute', parent: 'DDDModel', relationship: 'HAS_ATTRIBUTE' },
}
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const linkTypes = {
  context: { context: 'DEPENDS_ON' },
  command: { behavior: 'INVOKES' },
  behavior: { entity: 'OPERATES_ON', rule: 'GOVERNED_BY', event: 'EMITS' },
}
const edges = Object.values(linkTypes).flatMap(Object.values).join('|')

async function saveLinks(tx, model, links) {
  if (links === undefined) return model
  const allowed = linkTypes[model.kind]
  if (!allowed || !Array.isArray(links) || links.some(id => typeof id !== 'string' || !idPattern.test(id)) ||
      new Set(links).size !== links.length) throw new ModelError(400, 'Invalid relationships.')
  const context = model.kind === 'context'
  if (links.includes(model.id)) throw new ModelError(400, 'Cannot link a record to itself.')
  const scope = context
    ? 'MATCH (:DDDDomain {id: $parentId})<-[:HAS_DOMAIN]-(project:DDDProject) WITH project, id MATCH (project)-[:HAS_DOMAIN]->(:DDDDomain)-[:HAS_CONTEXT]->(t:DDDBoundedContext {id: id})'
    : 'MATCH (t:DDDModel {id: id, parentId: $parentId})'
  const { records } = await tx.run(
    `UNWIND $links AS id
     ${scope}
     WITH t ORDER BY t.id
     SET t._lock = true REMOVE t._lock
     RETURN t.id AS id, t.kind AS kind`, { links, parentId: model.parentId })
  if (records.length !== links.length || records.some(r => !Object.hasOwn(allowed, r.get('kind')))) {
    throw new ModelError(400, context ? 'Choose contexts in this project.' : 'Choose valid relationships within this aggregate.')
  }
  await tx.run(`MATCH (:DDDModel {id: $id})-[r:${edges}]->() DELETE r`, { id: model.id })
  for (const [kind, edge] of Object.entries(allowed)) {
    const ids = records.filter(r => r.get('kind') === kind).map(r => r.get('id'))
    if (ids.length) await tx.run(
      `MATCH (m:DDDModel {id: $id})
       UNWIND $ids AS targetId
       MATCH (t:DDDModel {id: targetId})
       CREATE (m)-[:${edge}]->(t)`, { id: model.id, ids })
  }
  return { ...model, links }
}

const projection = `m { .id, .kind, .parentId, .name, .description, .classification, .responsibilities, .rootFor, .dataType, .typeId, .enumValues, .defaultValue, .identifier, .required, .unique, .createdAt, .updatedAt, .direction,
  links: [(m)-[:${edges}]->(target) | target.id] } AS model`

class ModelError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const types = ['String', 'Integer', 'Decimal', 'Boolean', 'Date', 'DateTime', 'UUID', 'Enum', 'Custom']
const relationships = Object.values(kinds).map(k => k.relationship).filter(Boolean).join('|')

function attributeFields(body, text) {
  const dataType = text('dataType', 20)
  if (!types.includes(dataType)) throw new ModelError(400, 'Choose a valid data type.')
  for (const key of ['identifier', 'required', 'unique']) {
    if (body[key] !== undefined && typeof body[key] !== 'boolean') throw new ModelError(400, 'Invalid attribute flag.')
  }
  const identifier = body.identifier === true
  const defaultValue = text('defaultValue', 500)
  const typeId = dataType === 'Custom' ? text('typeId', 36) : ''
  const enumValues = dataType === 'Enum' ? text('enumValues', 2000).split(',').map(v => v.trim()) : []
  if (dataType === 'Enum' && (enumValues.some(v => !v) || new Set(enumValues).size !== enumValues.length)) {
    throw new ModelError(400, 'Enter distinct, comma-separated enum values.')
  }
  if (dataType === 'Custom' && !idPattern.test(typeId)) throw new ModelError(400, 'Choose a model type.')
  if (defaultValue) {
    const datePart = defaultValue.slice(0, 10)
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart) && Number.isFinite(Date.parse(datePart)) &&
      new Date(datePart).toISOString().startsWith(datePart)
    const valid = {
      String: true, Boolean: ['true', 'false'].includes(defaultValue),
      Integer: /^-?\d+$/.test(defaultValue), Decimal: /^-?\d+(\.\d+)?$/.test(defaultValue),
      UUID: idPattern.test(defaultValue), Enum: enumValues.includes(defaultValue),
      Date: validDate && defaultValue.length === 10,
      DateTime: validDate && defaultValue[10] === 'T' && Number.isFinite(Date.parse(defaultValue)),
      Custom: false,
    }
    if (!valid[dataType]) throw new ModelError(400, 'Default value does not match the data type.')
  }
  return {
    dataType, typeId, enumValues, defaultValue, identifier,
    required: identifier || !!body.required, unique: identifier || !!body.unique,
  }
}

async function validateAttribute(tx, parentId, data) {
  const { records } = await tx.run(
    `MATCH (owner:DDDModel {id: $parentId})
     WHERE owner.kind IN $owners
     OPTIONAL MATCH (agg:DDDAggregate)-[:HAS_ENTITY|HAS_COMMAND|HAS_EVENT|HAS_BEHAVIOR]->(owner)
     RETURN owner.kind AS kind, coalesce(agg.parentId, owner.parentId) AS contextId`,
    { parentId, owners: data.direction ? ['command', 'behavior', 'event'] : ['entity', 'valueObject'] })
  if (!records.length) throw new ModelError(400, 'Invalid owner for this field.')
  if (data.identifier && records[0].get('kind') !== 'entity') {
    throw new ModelError(400, 'Only entity attributes can be identifiers.')
  }
  if (!data.typeId) return
  const target = await tx.run(
    `MATCH (t:DDDModel {id: $typeId})
     WHERE t:DDDEntity OR t:DDDValueObject
     SET t._lock = true REMOVE t._lock
     WITH t OPTIONAL MATCH (a:DDDAggregate)-[:HAS_ENTITY]->(t)
     RETURN coalesce(a.parentId, t.parentId) AS contextId`, { typeId: data.typeId })
  if (!target.records.length || target.records[0].get('contextId') !== records[0].get('contextId')) {
    throw new ModelError(400, 'Choose a type in this bounded context.')
  }
}

// Serialize root changes on the aggregate. The unique rootFor constraint
// also prevents a second root if another writer races this transaction.
async function rootState(tx, parentId) {
  const { records } = await tx.run(
    `MATCH (a:DDDAggregate {id: $parentId})
     SET a._lock = true REMOVE a._lock
     WITH a OPTIONAL MATCH (a)-[:HAS_ENTITY]->(e)
     RETURN count(e) AS members`, { parentId })
  if (!records.length) throw new ModelError(404, 'Aggregate not found.')
  return records[0].get('members')
}

async function setRoot(tx, model) {
  await tx.run(
    `MATCH (a:DDDAggregate {id: $parentId})-[link:HAS_ROOT]->(old)
     DELETE link REMOVE old.rootFor SET old.updatedAt = $updatedAt`, model)
  const { records } = await tx.run(
    `MATCH (a:DDDAggregate {id: $parentId})-[:HAS_ENTITY]->(m:DDDEntity {id: $id})
     CREATE (a)-[:HAS_ROOT]->(m)
     SET m.rootFor = a.id RETURN ${projection}`, model)
  if (!records.length) throw new ModelError(409, 'Entity is not in this aggregate.')
  return records[0].get('model')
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
  if (kind === 'parameter') {
    data.direction = text('direction', 10)
    if (!['Input', 'Output'].includes(data.direction)) throw new ModelError(400, 'Choose Input or Output.')
  }
  if (kind === 'attribute' || kind === 'parameter') Object.assign(data, attributeFields(body, text))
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
  if (kind === 'attribute' || kind === 'parameter') await validateAttribute(tx, parentId, data)
  const first = kind === 'entity' && await rootState(tx, parentId) === 0
  // Only fixed labels and relationship types from kinds enter the query text.
  const match = parent ? `MATCH (p:${parent} {id: $parentId})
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
  const model = records[0].get('model')
  return first ? setRoot(tx, model) : saveLinks(tx, model, body.links)
}

async function change(tx, id, body, deleting) {
  if (!idPattern.test(id)) throw new ModelError(400, 'Invalid model ID.')
  const current = await tx.run(
    `MATCH (m:DDDModel {id: $id})
     SET m._lock = true REMOVE m._lock
     RETURN ${projection}, EXISTS { MATCH (m)-[:${relationships}]->() } AS hasChildren,
       EXISTS { MATCH (attr:DDDAttribute) WHERE attr.typeId = m.id } OR
       EXISTS { MATCH (p:DDDParameter) WHERE p.typeId = m.id } OR
       EXISTS { MATCH ()-[:${edges}]->(m) } AS referenced`,
    { id },
  )
  const record = current.records[0]
  if (!record) throw new ModelError(404, 'Model no longer exists.')
  const model = record.get('model')
  if (deleting) {
    if (record.get('hasChildren')) throw new ModelError(409, 'Remove the child records first.')
    if (record.get('referenced')) throw new ModelError(409, 'Remove references to this record first.')
    if (model.rootFor && await rootState(tx, model.parentId) > 1) {
      throw new ModelError(409, 'Choose another root first.')
    }
    await tx.run('MATCH (p:DDDPosition {modelId: $id}) DELETE p', { id })
    await tx.run(
      `MATCH (m:DDDModel {id: $id})
       OPTIONAL MATCH (:DDDModel)-[link:${relationships}|HAS_ROOT]->(m)
       WITH m, collect(link) AS incoming
       OPTIONAL MATCH (m)-[outgoing:${edges}]->()
       WITH m, incoming, collect(outgoing) AS outgoingLinks
       FOREACH (r IN incoming + outgoingLinks | DELETE r) DELETE m`, { id },
    )
    return model
  }
  const data = fields(body, model.kind)
  if (model.kind === 'attribute' || model.kind === 'parameter') await validateAttribute(tx, model.parentId, data)
  const promote = model.kind === 'entity' && body.makeRoot === true && !model.rootFor
  if (promote) await rootState(tx, model.parentId)
  const { records } = await tx.run(
    `MATCH (m:DDDModel {id: $id}) SET m += $fields RETURN ${projection}`,
    { id, fields: data },
  )
  const updated = records[0].get('model')
  return promote ? setRoot(tx, updated) : saveLinks(tx, updated, body.links)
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

  const layoutPath = path + '/layouts/:projectId/:view'
  const views = {
    domain: ['context', 'aggregate', 'entity', 'valueObject'],
    flow: ['aggregate', 'command', 'behavior', 'rule', 'event', 'entity'],
    contexts: ['context'],
  }
  app.get(layoutPath, async (req, res) => {
    const { projectId, view } = req.params
    if (!idPattern.test(projectId) || !Object.hasOwn(views, view)) return res.status(400).json({ error: 'Invalid diagram.' })
    try {
      const records = await runNeo4jQuery(
        `MATCH (p:DDDPosition {projectId: $projectId, view: $view})
         RETURN p { id: p.modelId, .x, .y } AS position`, { projectId, view })
      res.json(records.map(r => r.get('position')))
    } catch {
      res.status(503).json({ error: 'Unable to load diagram positions.' })
    }
  })

  app.put(layoutPath, requirePermission('designer:update'), async (req, res) => {
    const { projectId, view } = req.params
    const positions = req.body?.positions
    const coordinate = n => Number.isFinite(n) && Math.abs(n) <= 1000000
    if (!idPattern.test(projectId) || !Object.hasOwn(views, view) ||
        !Array.isArray(positions) || !positions.length ||
        positions.some(p => typeof p?.id !== 'string' || !idPattern.test(p.id) || !coordinate(p.x) || !coordinate(p.y)) ||
        new Set(positions.map(p => p.id)).size !== positions.length) {
      return res.status(400).json({ error: 'Invalid diagram positions.' })
    }
    try {
      await runNeo4jTransaction(async tx => {
        const result = await tx.run(
          `UNWIND $positions AS point
           MATCH (project:DDDProject {id: $projectId})-[:HAS_DOMAIN|HAS_CONTEXT|HAS_AGGREGATE|HAS_ENTITY|HAS_VALUE_OBJECT|HAS_COMMAND|HAS_BEHAVIOR|HAS_RULE|HAS_EVENT*2..4]->(m:DDDModel {id: point.id})
           WHERE m.kind IN $allowed
           WITH m, point ORDER BY m.id
           SET m._lock = true REMOVE m._lock
           MERGE (p:DDDPosition {modelId: m.id, view: $view})
           SET p.projectId = $projectId, p.x = point.x, p.y = point.y
           RETURN m.id AS id`, { projectId, view, positions, allowed: views[view] })
        if (result.records.length !== positions.length) throw new ModelError(409, 'Diagram changed. Refresh and try again.')
      })
      await auditLog(req, 'designer_layout_saved', { projectId, view, count: positions.length })
      res.status(204).end()
    } catch (error) {
      if (error instanceof ModelError) return res.status(error.status).json({ error: error.message })
      res.status(503).json({ error: 'Unable to save diagram positions.' })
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
