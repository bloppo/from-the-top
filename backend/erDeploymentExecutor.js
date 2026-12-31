const { createHmac, randomBytes } = require('node:crypto')
const { buildPlan, quote, requirePlan } = require('./erDeploymentPlan')

const signingKey = randomBytes(32)
const lifetime = 5 * 60 * 1000

function validate(body, execute) {
  const fields = ['schema', 'modelId', 'revision']
  if (execute) fields.push('confirmation', 'token', 'expiresAt')
  requirePlan(body && Object.keys(body).every(k => fields.includes(k)) &&
    typeof body.modelId === 'string' && body.modelId.length > 0 && body.modelId.length <= 100 &&
    Number.isSafeInteger(body.revision) && body.revision > 0, 'Invalid deployment request.', 400)
  quote(body.schema)
  requirePlan(!/^(pg_|information_schema$)/i.test(body.schema), 'System schemas are protected.', 400)
  if (execute) {
    requirePlan(body.confirmation === body.schema && typeof body.token === 'string' &&
      Number.isSafeInteger(body.expiresAt), 'Confirm the exact schema name and review the plan.', 400)
    requirePlan(body.expiresAt > Date.now(), 'Review expired. Prepare a new plan.')
  }
}

module.exports = function registerExecution(app, path, services, inspect) {
  const { requirePermission, postgresPool, runNeo4jQuery, auditLog, recordDeployment } = services

  async function prepare(req, db, expiresAt) {
    const { modelId, revision, schema } = req.body
    const [row] = await runNeo4jQuery(
      'MATCH (m:ERModel {id: $modelId}) RETURN m { .revision, .document } AS model', { modelId })
    const saved = row?.get('model')
    requirePlan(saved && saved.revision === revision, 'Model changed or missing. Reload before deploying.')
    const model = JSON.parse(saved.document)
    requirePlan(model.tables.length && model.tables.length <= 200, 'Choose a model with 1 to 200 tables.')
    const { rows: [snapshot] } = await db.query(inspect, [schema, model.tables.map(t => t.name)])
    const plan = buildPlan(model, schema, snapshot)
    const token = createHmac('sha256', signingKey).update(JSON.stringify([
      req.session.id, modelId, revision, schema, saved.document, snapshot, plan.statements, expiresAt,
    ])).digest('hex')
    return { ...plan, token, database: snapshot.database, expiresAt }
  }

  function handler(execute) {
    return async (req, res) => {
      res.set('Cache-Control', 'no-store')
      let client, committing = false, discard = false
      const metadata = {}
      try {
        validate(req.body, execute)
        const { schema, revision, modelId, token, expiresAt } = req.body
        Object.assign(metadata, { schema, revision, modelId })
        requirePlan(postgresPool, 'PostgreSQL is unavailable.', 503)
        if (!execute) {
          const plan = await prepare(req, postgresPool, Date.now() + lifetime)
          return res.json({ database: plan.database, statements: plan.statements, token: plan.token, expiresAt: plan.expiresAt })
        }

        client = await postgresPool.connect()
        await client.query('BEGIN')
        await client.query("SET LOCAL lock_timeout = '3s'")
        await client.query("SET LOCAL statement_timeout = '15s'")
        await client.query('SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext($1))', ['er-deploy:' + schema])
        const verify = async () => {
          const plan = await prepare(req, client, expiresAt)
          requirePlan(plan.token === token && expiresAt > Date.now(), 'Review expired or schema changed. Prepare a new plan.')
          return plan
        }
        const plan = await verify()
        if (plan.locks.length) {
          for (const table of plan.locks) await client.query('LOCK TABLE ONLY ' + table + ' IN ACCESS EXCLUSIVE MODE')
          await verify()
        }
        metadata.statementCount = plan.statements.length
        // The success event and DDL must commit together. Use the application's audit schema before narrowing search_path.
        await recordDeployment(client, req, { ...metadata, outcome: 'committed' })
        await client.query('SET LOCAL search_path = pg_catalog')
        for (const sql of plan.statements) await client.query({ text: sql, queryMode: 'extended' })
        committing = true
        await client.query('COMMIT')
        return res.json({ statementCount: metadata.statementCount })
      } catch (error) {
        if (client) {
          try { await client.query('ROLLBACK') } catch { discard = true }
          client.release(discard || committing)
          client = null
        }
        if (execute) await auditLog(req, 'erd_deployment_failed', { ...metadata, outcome: committing ? 'unknown' : 'failed' })
        const message = committing ? 'Commit unconfirmed. Check the live schema before retrying.' :
          execute ? 'Deployment failed. Check the schema and prepare a new plan.' : 'Unable to prepare deployment.'
        return res.status(error.planStatus || 503).json({ error: error.planStatus ? error.message : message })
      } finally {
        if (client) client.release()
      }
    }
  }

  app.post(path + '/prepare', requirePermission('erd:deploy'), handler(false))
  app.post(path + '/execute', requirePermission('erd:deploy'), handler(true))
}
