const { randomUUID } = require('node:crypto')
const validateMesh = require('./sculptureMesh')

const path = '/api/sculptures'
const projection = 's { .id, .name, .description, .createdAt, .createdBy, .updatedAt, .updatedBy, .revision, .document } AS design'

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

function materialProfile(value) {
  if (value === undefined) return
  const {name,thickness,radius,kFactor,correction,reference,enabled,showOriginal,showCompensated} = value ?? {}
  check(['Cardstock','Cardboard','Corrugated cardboard','Aluminum','Mild steel','Stainless steel','Custom'].includes(name) &&
    [thickness,radius,kFactor,correction].every(Number.isFinite) && thickness > 0 && radius >= 0 &&
    kFactor >= 0 && kFactor <= 1 && ['Outside','Inside'].includes(reference) &&
    [enabled,showOriginal,showCompensated].every(v => typeof v === 'boolean'),'Invalid material profile.')
  return {name,thickness,radius,kFactor,correction,reference,enabled,showOriginal,showCompensated}
}

function ribSettings(value) {
  if (value === undefined) return
  const {enabled,style,horizontal,vertical,transverse,ringWidth,inherit,thickness,clearance,slotClearance,
    automaticSlots,labels,overrides} = value ?? {}
  check([enabled,inherit,automaticSlots,labels].every(v => typeof v === 'boolean') &&
    ['Solid','Ring','Interlocking'].includes(style) &&
    [horizontal,vertical,transverse].every(n => Number.isInteger(n) && n >= 0 && n <= 24) &&
    [ringWidth,thickness,clearance,slotClearance].every(v => Number.isFinite(v) && v >= 0 && v <= 1e6) &&
    ringWidth > 0 && thickness > 0 && overrides && typeof overrides === 'object' && !Array.isArray(overrides),
  'Invalid rib settings.')
  for (const [id,n] of Object.entries(overrides)) {
    check(/^R[HVT](0[1-9]|1\d|2[0-4])$/.test(id) &&
      (n === null || (Number.isFinite(n) && Math.abs(n) <= 1e9)),'Invalid rib position.')
  }
  return {enabled,style,horizontal,vertical,transverse,ringWidth,inherit,thickness,clearance,slotClearance,
    automaticSlots,labels,overrides}
}

function gussetSettings(value) {
  if (value === undefined) return
  const {enabled,shape,contact,count,clearance,relief,inherit,thickness,labels,overrides} = value ?? {}
  check([enabled,inherit,labels].every(v => typeof v === 'boolean') &&
    ['Triangular','Truncated'].includes(shape) && Number.isInteger(count) && count >= 1 && count <= 8 &&
    [contact,clearance,relief,thickness].every(v => Number.isFinite(v) && v >= 0 && v <= 1e6) &&
    contact > 0 && thickness > 0 && overrides && typeof overrides === 'object' && !Array.isArray(overrides),
  'Invalid gusset settings.')
  for (const [id,n] of Object.entries(overrides)) {
    check(/^G(?:0[1-9]|[1-9]\d{1,4})-[1-8]$/.test(id) &&
      (n === null || (Number.isFinite(n) && n >= 0 && n <= 1e6)),'Invalid gusset assignment.')
  }
  return {enabled,shape,contact,count,clearance,relief,inherit,thickness,labels,overrides}
}

function laserSettings(value) {
  if (value === undefined) return
  const {compensate,kerf,exterior,interior,folds,panelIds,edgeIds,reference} = value ?? {}
  check([compensate,exterior,interior,folds,panelIds,edgeIds,reference].every(v => typeof v === 'boolean') &&
    Number.isFinite(kerf) && kerf>=0 && (!compensate || kerf>0) &&
    (exterior || interior || folds || panelIds || edgeIds),'Invalid laser settings.')
  return {compensate,kerf,exterior,interior,folds,panelIds,edgeIds,reference}
}

function sheetSettings(value) {
  if (value === undefined) return
  const {width,height,margin,gap,grainLocked,stock} = value ?? {}
  check([width,height,margin,gap].every(Number.isFinite) &&
    Math.min(width,height)>2*margin && Math.max(width,height)<=10000 &&
    margin>=0 && gap>=0 && gap<=10000 && typeof grainLocked==='boolean' &&
    ['All parts','Panels','Gussets','Ribs'].includes(stock),'Invalid sheet layout settings.')
  return {width,height,margin,gap,grainLocked,stock}
}

function fabricationSettings(value) {
  if (value === undefined) return
  const {tabs,output} = value ?? {}
  const {settings,overrides} = tabs ?? {}
  const {paper,orientation,margin,scope,calibration,panelIds,edgeIds,foldLines,dimensions} = output ?? {}
  check(['US Letter','US Legal','A4','A3'].includes(paper) &&
    ['Automatic','Portrait','Landscape'].includes(orientation) &&
    ['Selected panel','Selected pattern','All unique patterns','All panels',
      'Selected gusset','All gussets','Unique gusset patterns',
      'Selected rib','All ribs','Unique rib patterns','Complete fabrication set'].includes(scope) &&
    Number.isFinite(margin) && margin >= 0 && margin <= 70 &&
    [calibration,panelIds,edgeIds,foldLines,dimensions,settings?.enabled,settings?.foldLines,settings?.dimensions]
      .every(v => typeof v === 'boolean'),'Invalid fabrication settings.')
  function size(input) {
    const {depth,clearance,taper,shape} = input ?? {}
    check([depth,clearance,taper].every(Number.isFinite) && depth > 0 && clearance >= 0 && taper >= 0 && taper < 90 &&
      ['Rectangular','Trapezoidal'].includes(shape),'Invalid tab dimensions.')
    return {depth,clearance,taper,shape}
  }
  const clean = {}
  check(overrides && typeof overrides === 'object' && !Array.isArray(overrides) &&
    Object.keys(overrides).length <= 15000,'Invalid tab overrides.')
  for (const [id,entry] of Object.entries(overrides)) {
    check(/^E(?:0[1-9]|[1-9]\d{1,4})$/.test(id) && entry && typeof entry === 'object' && !Array.isArray(entry) &&
      (entry.owner == null || (typeof entry.owner === 'string' && /^P(?:0[1-9]|[1-9]\d{1,4})$/.test(entry.owner))),
    'Invalid tab assignment.')
    clean[id] = {owner:entry.owner,dimensions:entry.dimensions === undefined ? undefined : size(entry.dimensions)}
  }
  return {laser:laserSettings(value.laser),sheet:sheetSettings(value.sheet),tabs:{ribs:ribSettings(tabs.ribs),material:materialProfile(tabs.material),gussets:gussetSettings(tabs.gussets),
    settings:{...size(settings),enabled:settings.enabled,foldLines:settings.foldLines,dimensions:settings.dimensions},
    overrides:clean},output:{paper,orientation,margin,scope,calibration,panelIds,edgeIds,foldLines,dimensions}}
}

function configuration(input) {
  const fabrication = fabricationSettings(input?.fabrication)
  const { geometryVersion, modelType, edgeLength, unit, frequency, projection, display } = input ?? {}
  const { edges, surfaces, labels, separation } = display ?? {}
  check([edges,surfaces,labels].every(value => typeof value === 'boolean') &&
    Number.isInteger(separation) && separation >= 0 && separation <= 100, 'Invalid display settings.')
  if (geometryVersion === 2) return validateMesh(input, {edges,surfaces,labels,separation}, fabrication)
  check(geometryVersion === 1 && unit === 'mm' &&
    ['Tetrahedron','Cube','Octahedron','Dodecahedron','Icosahedron'].includes(modelType) &&
    Number.isFinite(edgeLength) && edgeLength >= 0.01 && edgeLength <= 1000000 &&
    Number.isInteger(frequency) && frequency >= 1 && frequency <= 4 &&
    ['Flat','Spherical'].includes(projection), 'Invalid or unsupported sculpture configuration.')
  if (fabrication) {
    const [faces,sides] = {Tetrahedron:[4,3],Cube:[6,4],Octahedron:[8,3],Dodecahedron:[12,5],Icosahedron:[20,3]}[modelType]
    const panels = frequency === 1 ? faces : faces*(sides === 3 ? 1 : sides)*frequency**2
    for (const id of Object.keys(fabrication.tabs.gussets?.overrides ?? {})) {
      check(Number(id.slice(1,-2)) <= panels*(frequency === 1 ? sides : 3)/2,'Unknown gusset edge.')
    }
    for (const [id,{owner}] of Object.entries(fabrication.tabs.overrides)) {
      check(Number(id.slice(1)) <= panels*(frequency === 1 ? sides : 3)/2 &&
        (!owner || Number(owner.slice(1)) <= panels),'Unknown tab edge or panel.')
    }
  }
  return { fabrication, geometryVersion, modelType, edgeLength, unit, frequency, projection, display: { edges, surfaces, labels, separation } }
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
