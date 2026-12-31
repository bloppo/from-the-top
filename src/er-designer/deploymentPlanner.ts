import { compareSchemas, type Change } from './schemaDiff'
import { fromMetadata } from './sqlParser'
import type { Model, SourceTable } from './types'

export type Snapshot = {
  database: string
  readOnly: boolean
  canCreate: boolean
  conflicts: string[]
  tables: (SourceTable & { owned: boolean })[]
}

export function classify(change: Change) {
  if (!change.operation) return 'Manual'
  if (['dropColumn', 'dropKey', 'dropForeign', 'type'].includes(change.operation.action)) return 'High'
  return change.risk ? 'Review' : 'Lower'
}

export function planDeployment(model: Model, schema: string, snapshot: Snapshot) {
  const source = snapshot.tables.map(t => ({ ...t, schema }))
  // An empty live schema is a valid baseline, even though an empty target is invalid.
  const baseline = source.length ? fromMetadata(source) : {
    model: { id: '', name: '', revision: 0, tables: [], relationships: [] }, warnings: [], errors: [],
  }
  const diff = compareSchemas({ ...baseline, schema }, model)
  const blockers: string[] = []
  if (snapshot.readOnly) blockers.push('The PostgreSQL connection is read-only.')
  if (snapshot.conflicts.length) diff.errors.push('Names already used by other objects: ' + snapshot.conflicts.join(', '))
  const ownership = new Map(source.map(t => [t.name, t.owned]))
  const checks = new Set<string>()
  const counts = { Lower: 0, Review: 0, High: 0, Manual: 0 }
  for (const change of diff.changes) {
    const op = change.operation
    if (op?.action === 'create' && !snapshot.canCreate) checks.add('CREATE privilege is missing on this schema.')
    if (ownership.get(change.table) === false) checks.add('Table ownership required for ' + change.table + '.')
    if (op?.action === 'add' && op.column.unique && !change.risk) change.risk = 'Verify unique values on existing rows'
    counts[classify(change)]++
  }
  blockers.push(...checks)
  const status = diff.errors.length || blockers.length ? 'Blocked' :
    counts.Manual || counts.High || counts.Review || diff.warnings.length ? 'Review required' :
      diff.changes.length ? 'Preliminary checks passed' : 'No changes detected'
  return { schema, database: snapshot.database, tableCount: source.length, diff, counts, blockers, status }
}

export type DeploymentPlan = ReturnType<typeof planDeployment>
