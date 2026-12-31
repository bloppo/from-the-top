// One catalog snapshot per check. Never accept SQL or read application rows.
const accessible = `n.nspname !~ '^pg_' AND n.nspname NOT IN ('information_schema', 'er_operations')
  AND has_schema_privilege(n.oid, 'USAGE')`

const schemas = `SELECT n.nspname AS name FROM pg_catalog.pg_namespace n
  WHERE ${accessible} ORDER BY n.nspname`

const inspect = `SELECT current_database() AS database, n.oid AS "schemaOid",
  current_setting('transaction_read_only')::boolean AS "readOnly",
  has_schema_privilege(n.oid, 'CREATE') AS "canCreate",
  EXISTS (SELECT FROM pg_catalog.pg_class t WHERE t.relnamespace = n.oid
    AND t.relkind IN ('r','p') AND NOT t.relispartition
    AND NOT has_table_privilege(t.oid, 'SELECT')) AS incomplete,
  ARRAY(SELECT t.relname::text FROM pg_catalog.pg_class t WHERE t.relnamespace = n.oid
    AND (t.relkind NOT IN ('r','p') OR t.relispartition) AND t.relname = ANY($2::text[])) AS conflicts,
  ARRAY(SELECT row_to_json(info) FROM (
    SELECT t.relname AS name, t.oid, pg_has_role(t.relowner, 'USAGE') AS owned,
      (t.relkind <> 'r' OR t.relhassubclass OR EXISTS
        (SELECT FROM pg_catalog.pg_inherits i WHERE i.inhrelid = t.oid)) AS inherited,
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
      WHERE k.conrelid = t.oid AND k.contype IN ('p','u','f','c') ORDER BY k.oid) AS constraints
    FROM pg_catalog.pg_class t
    WHERE t.relnamespace = n.oid AND t.relkind IN ('r','p') AND NOT t.relispartition
      AND has_table_privilege(t.oid, 'SELECT')
    ORDER BY t.relname LIMIT 201
  ) info) AS tables
  FROM pg_catalog.pg_namespace n WHERE ${accessible} AND n.nspname = $1`

module.exports = function registerDeployment(app, base, services) {
  const { requirePermission, postgresPool } = services
  const path = base + '/deployment'
  app.use(path, requirePermission('erd:import'), requirePermission('erd:create'))
  require('./erDeploymentExecutor')(app, path, services, inspect)
  require('./erDeploymentHistory').register(app, path, services)
  app.get(path + '/schemas', async (_req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!postgresPool) return res.status(503).json({ error: 'PostgreSQL is unavailable.' })
    try {
      const { rows } = await postgresPool.query(schemas)
      res.json(rows.map(row => row.name))
    } catch {
      res.status(503).json({ error: 'Could not list deployment schemas.' })
    }
  })
  app.post(path + '/check', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    const { schema, tables } = req.body ?? {}
    const valid = name => typeof name === 'string' && name.length && Buffer.byteLength(name) <= 63 && !/[\r\n\0]/.test(name)
    if (!valid(schema) || !Array.isArray(tables) || !tables.length || tables.length > 200 || !tables.every(valid)) {
      return res.status(400).json({ error: 'Select a schema and a model with 1 to 200 valid table names.' })
    }
    if (!postgresPool) return res.status(503).json({ error: 'PostgreSQL is unavailable.' })
    try {
      const { rows: [snapshot] } = await postgresPool.query(inspect, [schema, tables])
      if (!snapshot) return res.status(404).json({ error: 'Schema no longer accessible. Refresh the schema list.' })
      if (snapshot.incomplete) return res.status(409).json({ error: 'Some tables are inaccessible. Cannot compare the entire schema.' })
      if (snapshot.tables.length > 200) return res.status(400).json({ error: 'Select a schema with at most 200 tables.' })
      res.json(snapshot)
    } catch {
      res.status(503).json({ error: 'Could not inspect PostgreSQL metadata.' })
    }
  })
}
