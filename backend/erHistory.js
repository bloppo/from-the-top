const { isDeepStrictEqual } = require('node:util')

function describe(current, next) {
  const docs = model => [model, ...model.tables, ...model.tables.flatMap(t => t.columns), ...model.relationships]
    .filter(item => item.description || item.businessDefinition)
    .map(item => [item.id, item.description || '', item.businessDefinition || ''])
  const documented = !isDeepStrictEqual(docs(current), docs(next))
  const structure = model => model.tables.map(({ id, name, columns }) => ({ id, name, columns }))
  const sameSchema = isDeepStrictEqual(structure(current), structure(next)) &&
    isDeepStrictEqual(current.relationships, next.relationships)
  if (documented && sameSchema) return ['documentation', 'Updated documentation']
  if (current.name !== next.name && sameSchema) return ['rename', 'Renamed from ' + current.name]
  if (sameSchema) return ['layout', 'Repositioned tables']
  const changes = documented ? ['Updated documentation'] : []
  const columns = model => model.tables.flatMap(t => t.columns)
  for (const [kind, previous, proposed] of [
    ['tables', current.tables, next.tables],
    ['columns', columns(current), columns(next)],
    ['relationships', current.relationships, next.relationships],
  ]) {
    const old = new Map(previous.map(item => [item.id, item]))
    let added = 0
    let edited = 0
    for (const item of proposed) {
      const before = old.get(item.id)
      if (!before) added++
      else if (kind === 'tables' ? item.name !== before.name : !isDeepStrictEqual(before, item)) edited++
      old.delete(item.id)
    }
    if (added || edited || old.size) changes.push(kind + ' +' + added + ' / edited ' + edited + ' / removed ' + old.size)
  }
  return ['edit', changes.join(', ') || 'Updated diagram']
}

async function record(tx, model, actor, [kind, description], label = '', notes = '') {
  // Only the latest consecutive layout save by this user can be replaced.
  await tx.run(`
    MATCH (m:ERModel {id: $id})
    OPTIONAL MATCH (previous:ERVersion {modelId: $id})
    WHERE previous.revision = m.revision - 1 AND previous.kind = 'layout'
      AND $kind = 'layout' AND previous.actor = $actor
      AND previous.createdAt >= timestamp() - 300000
    WITH m, previous
    FOREACH (v IN CASE WHEN previous IS NULL THEN [] ELSE [previous] END | DELETE v)
    CREATE (:ERVersion {modelId: m.id, revision: m.revision, name: m.name,
      document: m.document, createdAt: timestamp(), actor: $actor, kind: $kind,
      description: $description, label: $label, notes: $notes})`,
    { id: model.id, actor, kind, description, label, notes })
}

const readVersion = `MATCH (v:ERVersion {modelId: $id, revision: toInteger($revision)})
  RETURN v {id: v.modelId, .name, .revision, .document} AS model`

function register(app, base, services, write, unpack) {
  const { requirePermission, runNeo4jQuery } = services
  const path = base + '/:id/history'
  app.get(path, async (req, res) => {
    try {
      const rows = await runNeo4jQuery(`MATCH (v:ERVersion {modelId: $id})
        RETURN v { .revision, .name, .actor, .kind, .createdAt, .description, .label, .notes } AS version
        ORDER BY v.revision DESC`, { id: req.params.id })
      res.set('Cache-Control', 'no-store').json(rows.map(row => row.get('version')))
    } catch {
      res.status(503).json({ error: 'Unable to load version history.' })
    }
  })
  app.get(path + '/:revision', async (req, res) => {
    try {
      const [row] = await runNeo4jQuery(readVersion, { id: req.params.id, revision: req.params.revision })
      if (!row) return res.status(404).json({ error: 'Version no longer available.' })
      res.set('Cache-Control', 'no-store').json(unpack(row))
    } catch {
      res.status(503).json({ error: 'Unable to load version.' })
    }
  })
  app.post(path, requirePermission('erd:update'), (req, res) => write(req, res, 'snapshot'))
  app.post(path + '/:revision/restore', requirePermission('erd:update'), (req, res) => write(req, res, 'restore'))
  app.post(path + '/:revision/duplicate', requirePermission('erd:create'), (req, res) => write(req, res, 'duplicate'))
}

module.exports = { register, readVersion, describe, record }
