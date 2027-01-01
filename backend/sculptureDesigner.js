const { randomUUID } = require('node:crypto')
const validateMesh = require('./sculptureMesh')

const path = '/api/sculptures'
const projection = 's { .id, .name, .description, .createdAt, .createdBy, .updatedAt, .updatedBy, .revision, .document } AS design'

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

function configuration(input) {
  const { geometryVersion, modelType, edgeLength, unit, frequency, projection, display } = input ?? {}
  const { edges, surfaces, labels, separation } = display ?? {}
  check([edges,surfaces,labels].every(value => typeof value === 'boolean') &&
    Number.isInteger(separation) && separation >= 0 && separation <= 100, 'Invalid display settings.')
  if (geometryVersion === 2) return validateMesh(input, {edges,surfaces,labels,separation})
  check(geometryVersion === 1 && unit === 'mm' &&
    ['Tetrahedron','Cube','Octahedron','Dodecahedron','Icosahedron'].includes(modelType) &&
    Number.isFinite(edgeLength) && edgeLength >= 0.01 && edgeLength <= 1000000 &&
    Number.isInteger(frequency) && frequency >= 1 && frequency <= 4 &&
    ['Flat','Spherical'].includes(projection), 'Invalid or unsupported sculpture configuration.')
  return { geometryVersion, modelType, edgeLength, unit, frequency, projection, display: { edges, surfaces, labels, separation } }
}

function unpack(record) {
  const { document, ...design } = record.get('design')
  return { ...design, configuration: configuration(JSON.parse(document)) }
}

function failure(res, error) {
  if (error.code === 'Neo.ClientError.Schema.ConstraintValidationFailed') {
    return res.status(409).json({ error: 'A sculpture with that name already exists.' })
  }
  if (error.status) return res.status(error.status).json({ error: error.message })
  return res.status(503).json({ error: 'Unable to access the sculpture library.' })
}

module.exports = function registerSculptureDesigner(app, services) {
  const { requireAuthentication, requirePermission, runNeo4jQuery, runNeo4jTransaction, auditLog } = services
  app.use(path, requireAuthentication, requirePermission('sculpture:read'))
  app.get([path, path + '/:id'], async (req, res) => {
    try {
      const { id } = req.params
      const records = await runNeo4jQuery('MATCH (s:SculptureDesign) ' +
        (id ? 'WHERE s.id = $id ' : '') + 'RETURN ' + projection + ' ORDER BY s.updatedAt DESC', id ? { id } : {})
      check(!id || records.length, 'Sculpture no longer exists.', 404)
      res.set('Cache-Control','no-store').json(id ? unpack(records[0]) : records.map(record => {
        const design = unpack(record)
        const config = design.configuration
        if (req.query.summary === '1' && config.geometryVersion === 2) {
          design.configuration = { geometryVersion:2, modelType:config.modelType, filename:config.filename,
            format:config.format, panelCount:config.mesh.triangles.length, originalPanels:config.simplification?.originalPanels }
        }
        return design
      }))
    } catch (error) {
      failure(res, error)
    }
  })

  function write(action) {
    return async (req, res) => {
      const create = action === 'created' || action === 'duplicated'
      const remove = action === 'deleted'
      const id = create ? randomUUID() : req.params.id
      const body = req.body ?? {}
      try {
        const result = await runNeo4jTransaction(async tx => {
          let current
          if (req.params.id) {
            check(Number.isSafeInteger(body.revision) && body.revision > 0, 'A valid revision is required.')
            // Acquire the node write lock before reading the revision, including for delete.
            const locked = await tx.run('MATCH (s:SculptureDesign {id:$id}) SET s._lock = true REMOVE s._lock RETURN ' +
              projection, { id: req.params.id })
            check(locked.records.length, 'Sculpture no longer exists.', 404)
            current = unpack(locked.records[0])
            check(body.revision === current.revision, 'This design changed. Reopen it or save your edits as a new design.', 409)
          }
          if (remove) {
            check(body.confirmed === true, 'Confirm deletion first.')
            await tx.run('MATCH (s:SculptureDesign {id:$id}) DELETE s', { id })
            return current
          }
          const name = typeof body.name === 'string' ? body.name.trim() : ''
          check(name && name.length <= 100 && !/[\r\n]/.test(name), 'Enter a name of 1 to 100 characters.')
          const copy = action === 'duplicated' || action === 'renamed'
          const description = copy ? current.description : body.description ?? ''
          check(typeof description === 'string' && description.length <= 2000, 'Notes cannot exceed 2,000 characters.')
          const config = copy ? current.configuration : configuration(body.configuration)
          const statement = (create
            ? 'CREATE (s:SculptureDesign {id:$id, createdBy:$actor, createdAt:$now}) '
            : 'MATCH (s:SculptureDesign {id:$id}) ') +
            'SET s.name=$name, s.nameKey=$nameKey, s.description=$description, s.document=$document, ' +
            's.updatedBy=$actor, s.updatedAt=$now, s.revision=coalesce(s.revision,0)+1 RETURN ' + projection
          const saved = await tx.run(statement, { id, name, nameKey: name.normalize('NFKC').toLowerCase(),
            description: description.trim(), document: JSON.stringify(config), actor: req.session.username, now: new Date().toISOString() })
          return unpack(saved.records[0])
        })
        await auditLog(req, 'sculpture_' + action, { modelId: id, revision: result.revision })
        if (remove) return res.status(204).end()
        res.status(create ? 201 : 200).json(result)
      } catch (error) {
        failure(res, error)
      }
    }
  }

  app.post(path, requirePermission('sculpture:create'), write('created'))
  app.post(path + '/:id/duplicate', requirePermission('sculpture:create'), write('duplicated'))
  app.put(path + '/:id', requirePermission('sculpture:update'), write('updated'))
  app.patch(path + '/:id', requirePermission('sculpture:update'), write('renamed'))
  app.delete(path + '/:id', requirePermission('sculpture:delete'), write('deleted'))
}
