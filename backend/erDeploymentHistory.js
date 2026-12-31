const { requirePlan } = require('./erDeploymentPlan')

const history = 'er_operations.deployment_history'
const summary = `id, recorded_at AS "recordedAt", actor, model_id AS "modelId", model_name AS "modelName",
  revision, database_name AS database, schema_name AS schema, outcome, duration_ms AS "durationMs",
  statement_count AS "statementCount", error_message AS "errorMessage", baseline IS NOT NULL AS "hasBaseline"`

// Read metadata only. Compare expressions internally without returning their text to the browser.
const catalog = `SELECT
  EXISTS (SELECT FROM pg_catalog.pg_class t WHERE t.relnamespace = n.oid
    AND t.relkind IN ('r','p') AND NOT t.relispartition
    AND NOT has_table_privilege(t.oid, 'SELECT')) AS incomplete,
  ARRAY(SELECT row_to_json(info) FROM (
    SELECT t.relname AS name,
      ARRAY(SELECT json_build_object('name', a.attname, 'type', format_type(a.atttypid, a.atttypmod),
        'required', a.attnotnull, 'identity', a.attidentity, 'generated', a.attgenerated,
        'initial', pg_get_expr(d.adbin, d.adrelid))
        FROM pg_catalog.pg_attribute a
        LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
        WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum) AS columns,
      ARRAY(SELECT json_build_object('name', k.conname, 'kind', k.contype,
        'definition', pg_get_constraintdef(k.oid), 'validated', k.convalidated)
        FROM pg_catalog.pg_constraint k WHERE k.conrelid = t.oid ORDER BY k.conname) AS constraints
    FROM pg_catalog.pg_class t
    WHERE t.relnamespace = n.oid AND t.relkind IN ('r','p') AND NOT t.relispartition
      AND has_table_privilege(t.oid, 'SELECT')
    ORDER BY t.relname
  ) info) AS tables
  FROM pg_catalog.pg_namespace n WHERE n.nspname = $1 AND has_schema_privilege(n.oid, 'USAGE')`

async function snapshot(db, schema) {
  const { rows: [result] } = await db.query(catalog, [schema])
  requirePlan(result && !result.incomplete && Array.isArray(result.tables),
    'Cannot inspect the complete target schema. Check schema and table access.')
  return result.tables
}

async function record(db, attempt, outcome, error, baseline = null) {
  const { id, actor, modelId, modelName, revision, schema, started, statements } = attempt
  await db.query(`INSERT INTO ${history}
    (id, actor, model_id, model_name, revision, schema_name, outcome, duration_ms,
     statement_count, statements, error_message, baseline)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12::jsonb)
    ON CONFLICT (id) DO NOTHING`, [
    id, actor, modelId, modelName, revision, schema, outcome, Math.max(0, Date.now() - started),
    statements.length, JSON.stringify(statements), error, baseline && JSON.stringify(baseline),
  ])
}

function differences(before, after) {
  const changes = []
  function compare(oldItems, newItems, visit) {
    const left = new Map(oldItems.map(item => [item.name, item]))
    const right = new Map(newItems.map(item => [item.name, item]))
    for (const name of new Set([...left.keys(), ...right.keys()])) visit(name, left.get(name), right.get(name))
  }
  compare(before, after, (table, oldTable, newTable) => {
    if (!oldTable || !newTable) {
      changes.push({ table, kind: 'Table', change: oldTable ? 'Removed' : 'Added' })
      return
    }
    for (const group of ['columns', 'constraints']) {
      compare(oldTable[group], newTable[group], (name, prior, current) => {
        const fields = prior && current ? Object.keys(current).filter(k => prior[k] !== current[k]) : []
        if (prior && current && !fields.length) return
        const kind = group === 'columns' ? 'Column' : (current ?? prior).kind === 'f' ? 'Foreign key' : 'Constraint'
        changes.push({ table, name, kind, change: !prior ? 'Added' : !current ? 'Removed' : 'Modified', fields })
      })
    }
  })
  return changes
}

function register(app, base, { postgresPool, requirePermission }) {
  const path = base + '/runs'
  app.use(path, requirePermission('erd:deploy'))
  function read(action) {
    return async (req, res) => {
      res.set('Cache-Control', 'no-store')
      try {
        requirePlan(postgresPool, 'PostgreSQL is unavailable.', 503)
        res.json(await action(req))
      } catch (error) {
        const message = ['42P01', '3F000'].includes(error.code)
          ? 'Install the PostgreSQL deployment history migration first.' : 'Unable to read deployment history.'
        res.status(error.planStatus || 503).json({ error: error.planStatus ? error.message : message })
      }
    }
  }

  app.get(path, read(async req => {
    const { search = '', outcome = '', offset = '0' } = req.query
    requirePlan(typeof search === 'string' && search.length <= 100 && !search.includes('\0') &&
      ['', 'committed', 'failed', 'unknown'].includes(outcome) &&
      typeof offset === 'string' && /^\d{1,8}$/.test(offset), 'Invalid deployment filters.', 400)
    const { rows } = await postgresPool.query(`SELECT ${summary} FROM ${history}
      WHERE ($1 = '' OR outcome = $1)
        AND strpos(lower(concat_ws(' ', model_id, model_name, actor, database_name, schema_name)), lower($2)) > 0
      ORDER BY recorded_at DESC, id DESC LIMIT 26 OFFSET $3`, [outcome, search.trim(), Number(offset)])
    return { items: rows.slice(0, 25), more: rows.length > 25 }
  }))

  app.get(path + '/:id', read(async req => {
    const { rows: [item] } = await postgresPool.query(
      `SELECT ${summary}, statements FROM ${history} WHERE id = $1`, [req.params.id])
    requirePlan(item, 'Deployment not found.', 404)
    return item
  }))

  app.get(path + '/:id/drift', read(async req => {
    const { rows: [base] } = await postgresPool.query(`SELECT id, recorded_at AS "recordedAt",
      schema_name AS schema, baseline FROM ${history}
      WHERE database_name = current_database() AND outcome = 'committed'
        AND (database_name, schema_name) = (SELECT database_name, schema_name FROM ${history} WHERE id = $1)
      ORDER BY recorded_at DESC, id DESC LIMIT 1`, [req.params.id])
    requirePlan(base?.baseline, 'No successful deployment with a snapshot is available for this schema.')
    const current = await snapshot(postgresPool, base.schema)
    return { id: base.id, recordedAt: base.recordedAt, changes: differences(base.baseline, current) }
  }))
}

module.exports = { register, snapshot, record, differences }
