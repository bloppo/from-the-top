const { randomUUID } = require('node:crypto')
const history = require('./erHistory')
const { isDeepStrictEqual } = require('node:util')

function check(condition, message = 'Invalid diagram.', status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status })
}

function nameOf(value) {
  check(typeof value === 'string' && value.trim() && value.length <= 80, 'Enter a name of up to 80 characters.')
  return value.trim()
}

function documentation(item, column = false) {
  const values = {}
  for (const key of column ? ['description', 'businessDefinition'] : ['description']) {
    const text = item?.[key]
    if (text === undefined) continue
    check(typeof text === 'string' && text.length <= 1000 && !text.includes('\0'), 'Documentation fields must contain up to 1,000 characters.')
    if (text.trim()) values[key] = text.trim()
  }
  return values
}

function validate(input) {
  const entries = new Map()
  const columns = new Map()
  function identify(item) {
    check(typeof item?.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(item.id) && !entries.has(item.id))
    entries.set(item.id, null)
    return item.id
  }
  function named(items, parse) {
    check(Array.isArray(items))
    const names = new Set()
    return items.map(item => {
      const id = identify(item)
      const name = nameOf(item.name)
      check(!names.has(name.toLowerCase()), 'Duplicate table or column name.')
      names.add(name.toLowerCase())
      return parse(item, id, name)
    })
  }

  const tables = named(input.tables, (table, id, name) => {
    const { x, y } = table
    check([x, y].every(n => Number.isFinite(n) && Math.abs(n) <= 100000))
    const details = documentation(table)
    entries.set(id, { kind: 'table', name, x, y, ...details })
    const fields = named(table.columns, (field, key, label) => {
      const { dataType, primary, nullable, unique, defaultValue } = field
      check(typeof dataType === 'string' && /^[A-Z][A-Z0-9_ () ,]{0,39}$/.test(dataType))
      check([primary, nullable, unique].every(flag => typeof flag === 'boolean'))
      check(!primary || !nullable, 'A primary key cannot be nullable.')
      check(typeof defaultValue === 'string' && defaultValue.length <= 200)
      const column = { id: key, name: label, dataType, primary, nullable, unique, defaultValue, ...documentation(field, true) }
      entries.set(key, { kind: 'column', table: id, ...column })
      columns.set(key, column)
      return column
    })
    return { id, name, x, y, columns: fields, ...details }
  })

  check(Array.isArray(input.relationships))
  const pairs = new Set()
  const relationships = input.relationships.map(item => {
    const id = identify(item)
    const { source, target, cardinality } = item
    const a = columns.get(source)
    const b = columns.get(target)
    check(a && b && a !== b, 'Choose two distinct columns. Remove links before deleting their columns.')
    check(['1:1', '1:N', 'M:N'].includes(cardinality))
    check(a.primary || a.unique, 'The source must be a primary or unique key.')
    if (cardinality === 'M:N') check(b.primary || b.unique, 'Many-to-many requires two keys.')
    else check(a.dataType === b.dataType, 'Linked column types must match.')
    const pair = source < target ? source + ':' + target : target + ':' + source
    check(!pairs.has(pair), 'These columns are already linked.')
    pairs.add(pair)
    const link = { id, source, target, cardinality, ...documentation(item) }
    entries.set(id, { kind: 'relationship', ...link })
    return link
  })
  const document = JSON.stringify({ tables, relationships, ...documentation(input) })
  check(Buffer.byteLength(document) <= 90000, 'This model exceeds the 90 KB diagram limit.')
  return { entries, document }
}

function unpack(record) {
  const { document, ...model } = record.get('model')
  return { ...model, ...JSON.parse(document) }
}

module.exports = function registerERDesigner(app, services) {
  const { requireAuthentication, requirePermission, runNeo4jQuery, runNeo4jTransaction, auditLog } = services
  const path = '/api/er-designer'
  const projection = 'm { .id, .name, .revision, .document } AS model'
  app.use(path, requireAuthentication, requirePermission('erd:read'))
  require('./erImport')(app, path, services, (req, res) => write(req, res, 'import'))
  require('./erDeployment')(app, path, services)
  history.register(app, path, services, write, unpack)
  app.get(path, async (_req, res) => {
    try {
      const records = await runNeo4jQuery('MATCH (m:ERModel) RETURN ' + projection + ' ORDER BY m.nameKey')
      res.set('Cache-Control', 'no-store').json(records.map(unpack))
    } catch {
      res.status(503).json({ error: 'Unable to load ER models.' })
    }
  })

  async function write(req, res, mode = '') {
    const create = req.method === 'POST' && !['restore', 'snapshot'].includes(mode)
    const remove = req.method === 'DELETE'
    const id = create ? randomUUID() : req.params.id
    try {
      const result = await runNeo4jTransaction(async tx => {
        let document = JSON.stringify({ tables: [], relationships: [], ...documentation(req.body) })
        let name = req.body?.name
        let label = ''
        let notes = ''
        let entry = ['create', 'Created model']
        let historical
        if (mode === 'restore' || mode === 'duplicate') {
          check(/^[1-9]\d*$/.test(req.params.revision), 'Invalid version.')
          const version = await tx.run(history.readVersion, { id: req.params.id, revision: req.params.revision })
          check(version.records.length, 'Version no longer available.', 404)
          historical = unpack(version.records[0])
          if (mode === 'duplicate') {
            document = validate(historical).document
            entry = ['duplicate', 'Copied ' + historical.name + ' v' + historical.revision]
          }
        }
        if (mode === 'import') {
          entry = ['import', 'Imported model']
          check(create && req.body?.tables?.length, 'Select at least one table.')
          document = validate(req.body).document
        }
        if (!create) {
          const locked = await tx.run('MATCH (m:ERModel {id: $id}) SET m.lock = true REMOVE m.lock RETURN ' + projection, { id })
          check(locked.records.length, 'Model no longer exists.', 404)
          const current = unpack(locked.records[0])
          check(current.revision === req.body?.revision, 'Model changed. Reload before editing.', 409)
          if (remove) {
            await tx.run('MATCH (v:ERVersion {modelId: $id}) DELETE v', { id })
            await tx.run('MATCH (m:ERModel {id: $id}) DELETE m', { id })
            return null
          }
          let next = req.body
          if (mode === 'snapshot') {
            label = nameOf(req.body.label)
            check(typeof (req.body.notes ?? '') === 'string' && (req.body.notes ?? '').length <= 500, 'Notes must be at most 500 characters.')
            notes = (req.body.notes ?? '').trim()
            next = current
            entry = ['snapshot', 'Named snapshot']
          } else if (mode === 'restore') {
            next = historical
            entry = ['restore', 'Restored v' + historical.revision]
          }
          name = next.name
          const before = validate(current).entries
          const proposed = validate(next)
          const after = proposed.entries
          document = proposed.document
          let changed = false
          function requireGrant(action) {
            check(req.session.permissions.includes('erd:' + action), 'Permission denied.', 403)
            changed = true
          }
          if (current.name !== name || current.description !== documentation(next).description) requireGrant('update')
          for (const [key, value] of before) {
            const next = after.get(key)
            if (!next) requireGrant('delete')
            else {
              check(next.kind === value.kind && next.table === value.table)
              if (!isDeepStrictEqual(value, next)) requireGrant('update')
            }
          }
          for (const key of after.keys()) if (!before.has(key)) requireGrant('create')
          check(changed || mode === 'snapshot' || mode === 'restore', 'No changes to save.')
          if (!mode) entry = history.describe(current, next)
        }
        name = nameOf(name)
        const query = (create ? 'CREATE' : 'MATCH') + ' (m:ERModel {id: $id}) ' +
          'SET m.name = $name, m.nameKey = $nameKey, m.document = $document, m.revision = coalesce(m.revision, 0) + 1 RETURN ' + projection
        const saved = await tx.run(query, { id, name, nameKey: name.toLowerCase(), document })
        const model = unpack(saved.records[0])
        await history.record(tx, model, req.session.username, entry, label, notes)
        return model
      })
      const action = { import: 'imported', restore: 'restored', snapshot: 'snapshot', duplicate: 'duplicated' }[mode] ||
        (create ? 'created' : remove ? 'deleted' : 'updated')
      await auditLog(req, 'erd_' + action, { modelId: id, revision: result?.revision, sourceRevision: req.params.revision })
      if (remove) return res.status(204).end()
      res.status(create ? 201 : 200).json(result)
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message })
      if (error.code === 'Neo.ClientError.Schema.ConstraintValidationFailed') return res.status(409).json({ error: 'Model name already exists.' })
      res.status(503).json({ error: 'Unable to save ER model.' })
    }
  }
  app.post(path, requirePermission('erd:create'), (req, res) => write(req, res))
  app.put(path + '/:id', (req, res) => write(req, res))
  app.delete(path + '/:id', requirePermission('erd:delete'), (req, res) => write(req, res))
}
