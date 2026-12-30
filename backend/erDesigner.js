const { randomUUID } = require('node:crypto')
const { isDeepStrictEqual } = require('node:util')

function check(condition, message = 'Invalid diagram.', status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status })
}

function nameOf(value) {
  check(typeof value === 'string' && value.trim() && value.length <= 80, 'Enter a name of up to 80 characters.')
  return value.trim()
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
    entries.set(id, { kind: 'table', name, x, y })
    const fields = named(table.columns, (field, key, label) => {
      const { dataType, primary, nullable, unique, defaultValue } = field
      check(typeof dataType === 'string' && /^[A-Z][A-Z0-9_ () ,]{0,39}$/.test(dataType))
      check([primary, nullable, unique].every(flag => typeof flag === 'boolean'))
      check(!primary || !nullable, 'A primary key cannot be nullable.')
      check(typeof defaultValue === 'string' && defaultValue.length <= 200)
      const column = { id: key, name: label, dataType, primary, nullable, unique, defaultValue }
      entries.set(key, { kind: 'column', table: id, ...column })
      columns.set(key, column)
      return column
    })
    return { id, name, x, y, columns: fields }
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
    const link = { id, source, target, cardinality }
    entries.set(id, { kind: 'relationship', ...link })
    return link
  })
  const document = JSON.stringify({ tables, relationships })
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
  require('./erImport')(app, path, services, (req, res) => write(req, res, true))
  app.get(path, async (_req, res) => {
    try {
      const records = await runNeo4jQuery('MATCH (m:ERModel) RETURN ' + projection + ' ORDER BY m.nameKey')
      res.set('Cache-Control', 'no-store').json(records.map(unpack))
    } catch {
      res.status(503).json({ error: 'Unable to load ER models.' })
    }
  })

  async function write(req, res, importing = false) {
    const create = req.method === 'POST'
    const remove = req.method === 'DELETE'
    const id = create ? randomUUID() : req.params.id
    try {
      const result = await runNeo4jTransaction(async tx => {
        let document = '{"tables":[],"relationships":[]}'
        if (importing) {
          check(create && req.body?.tables?.length, 'Select at least one table.')
          document = validate(req.body).document
        }
        if (!create) {
          const locked = await tx.run('MATCH (m:ERModel {id: $id}) SET m.lock = true REMOVE m.lock RETURN ' + projection, { id })
          check(locked.records.length, 'Model no longer exists.', 404)
          const current = unpack(locked.records[0])
          check(current.revision === req.body?.revision, 'Model changed. Reload before editing.', 409)
          if (remove) {
            await tx.run('MATCH (m:ERModel {id: $id}) DELETE m', { id })
            return null
          }
          const before = validate(current).entries
          const proposed = validate(req.body)
          const after = proposed.entries
          document = proposed.document
          let changed = false
          function requireGrant(action) {
            check(req.session.permissions.includes('erd:' + action), 'Permission denied.', 403)
            changed = true
          }
          if (current.name !== req.body.name) requireGrant('update')
          for (const [key, value] of before) {
            const next = after.get(key)
            if (!next) requireGrant('delete')
            else {
              check(next.kind === value.kind && next.table === value.table)
              if (!isDeepStrictEqual(value, next)) requireGrant('update')
            }
          }
          for (const key of after.keys()) if (!before.has(key)) requireGrant('create')
          check(changed, 'No changes to save.')
        }
        const name = nameOf(req.body?.name)
        const query = (create ? 'CREATE' : 'MATCH') + ' (m:ERModel {id: $id}) ' +
          'SET m.name = $name, m.nameKey = $nameKey, m.document = $document, m.revision = coalesce(m.revision, 0) + 1 RETURN ' + projection
        const saved = await tx.run(query, { id, name, nameKey: name.toLowerCase(), document })
        return unpack(saved.records[0])
      })
      const action = importing ? 'imported' : create ? 'created' : remove ? 'deleted' : 'updated'
      await auditLog(req, 'erd_' + action, { modelId: id })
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
