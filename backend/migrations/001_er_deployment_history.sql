-- Run in the application PostgreSQL database as the application owner.
BEGIN;
CREATE SCHEMA IF NOT EXISTS er_operations;
REVOKE ALL ON SCHEMA er_operations FROM PUBLIC;

CREATE TABLE IF NOT EXISTS er_operations.deployment_history (
  id text PRIMARY KEY,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor text,
  model_id text,
  model_name text,
  revision bigint,
  database_name text NOT NULL DEFAULT current_database(),
  schema_name text,
  outcome text NOT NULL CHECK (outcome IN ('committed', 'failed', 'unknown')),
  duration_ms bigint,
  statement_count integer,
  statements jsonb,
  error_message text,
  baseline jsonb
);
REVOKE ALL ON er_operations.deployment_history FROM PUBLIC;
CREATE INDEX IF NOT EXISTS deployment_history_recent
  ON er_operations.deployment_history (recorded_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS deployment_history_baseline
  ON er_operations.deployment_history (database_name, schema_name, recorded_at DESC, id DESC)
  WHERE outcome = 'committed';

-- Carry forward available audit summaries once, without inventing SQL or snapshots.
INSERT INTO er_operations.deployment_history
  (id, recorded_at, actor, model_id, revision, schema_name, outcome, statement_count)
SELECT 'audit-' || id, created_at, actor_username, metadata->>'modelId',
       (metadata->>'revision')::bigint, metadata->>'schema',
       CASE WHEN event_type = 'erd_deployed' THEN 'committed'
            WHEN metadata->>'outcome' = 'unknown' THEN 'unknown' ELSE 'failed' END,
       (metadata->>'statementCount')::integer
FROM audit_events
WHERE event_type IN ('erd_deployed', 'erd_deployment_failed')
  AND NOT (metadata ? 'deploymentId')
ON CONFLICT (id) DO NOTHING;
COMMIT;
