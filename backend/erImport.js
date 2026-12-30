// Only catalog metadata is selected. Never interpolate a schema or table name.
const visible = `
  FROM pg_catalog.pg_class t
  JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
  WHERE t.relkind IN ('r', 'p') AND NOT t.relispartition
    AND n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
    AND has_schema_privilege(n.oid, 'USAGE') AND has_table_privilege(t.oid, 'SELECT')`

const metadata = `
  SELECT t.relname AS name,
    ARRAY(SELECT json_build_object(
      'name', a.attname, 'dataType', format_type(a.atttypid, a.atttypmod),
      'nullable', NOT a.attnotnull, 'hasDefault', a.atthasdef OR a.attidentity <> '')
      FROM pg_catalog.pg_attribute a
      WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
      ORDER BY a.attnum) AS columns,
    ARRAY(SELECT json_build_object(
      'kind', k.contype, 'name', k.conname,
      'columns', ARRAY(SELECT a.attname FROM unnest(k.conkey) WITH ORDINALITY x(num, pos)
        JOIN pg_catalog.pg_attribute a ON a.attrelid = t.oid AND a.attnum = x.num ORDER BY x.pos),
      'target', r.relname, 'schema', s.nspname, 'field', f.attname)
      FROM pg_catalog.pg_constraint k
      LEFT JOIN pg_catalog.pg_class r ON r.oid = k.confrelid
      LEFT JOIN pg_catalog.pg_namespace s ON s.oid = r.relnamespace
      LEFT JOIN pg_catalog.pg_attribute f ON f.attrelid = r.oid AND f.attnum = k.confkey[1]
      WHERE k.conrelid = t.oid AND k.contype IN ('p','u','f','c')) AS constraints
  ${visible} AND n.nspname = $1 AND t.relname = ANY($2::text[]) ORDER BY t.relname`

module.exports = function registerImport(app, base, services, save) {
  const { requirePermission, postgresPool, auditLog } = services
  const path = base + '/import'
  app.use(path, requirePermission('erd:import'), requirePermission('erd:create'))
  app.post(path, save)
  app.get(path + '/catalog', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!postgresPool) return res.status(503).json({ error: 'PostgreSQL is unavailable.' })
    try {
      const result = await postgresPool.query('SELECT n.nspname AS schema, t.relname AS name ' + visible + ' ORDER BY 1, 2')
      res.json(result.rows)
    } catch {
      res.status(503).json({ error: 'Unable to list tables.' })
    }
  })
  app.post(path + '/preview', async (req, res) => {
    const { schema, tables } = req.body ?? {}
    const valid = value => typeof value === 'string' && value.length > 0 && value.length <= 63
    if (!valid(schema) || !Array.isArray(tables) || !tables.length || tables.length > 200 || !tables.every(valid)) {
      return res.status(400).json({ error: 'Choose a schema and up to 200 tables.' })
    }
    try {
      const result = await postgresPool.query(metadata, [schema, tables])
      if (result.rows.length !== tables.length) return res.status(409).json({ error: 'Table list changed. Refresh the catalog.' })
      await auditLog(req, 'erd_metadata_preview', { count: tables.length })
      res.set('Cache-Control', 'no-store').json(result.rows)
    } catch {
      res.status(503).json({ error: 'Unable to inspect PostgreSQL metadata.' })
    }
  })
}
