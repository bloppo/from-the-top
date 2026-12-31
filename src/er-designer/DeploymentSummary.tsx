import type { DeploymentPlan } from './deploymentPlanner'

export default function DeploymentSummary({ plan }: { plan: DeploymentPlan }) {
  const { status, database, schema, tableCount, counts, blockers } = plan
  return <section className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
    <div className="flex flex-wrap justify-between gap-2">
      <strong className={status === 'Blocked' ? 'text-red-800' : status === 'Review required' ? 'text-amber-900' : 'text-emerald-800'}>
        {status}
      </strong>
      <span>{database} / {schema} · {tableCount} live tables</span>
    </div>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {Object.entries(counts).map(([level, count]) => <div key={level} className="rounded-md bg-white p-2">
        <dt className="text-xs text-slate-600">{level === 'High' || level === 'Lower' ? level + ' risk' : level}</dt>
        <dd className="text-xl font-semibold">{count}</dd>
      </div>)}
    </dl>
    {blockers.map(message => <p role="alert" className="text-red-800" key={message}>{message}</p>)}
    <p>High risk includes type conversions and drops. Manual changes have no SQL.
      Risky operations start excluded. Selections only affect the downloadable SQL preview.
      Deployment uses a separate server review of new tables and nullable column additions.</p>
    <p className="text-slate-600">Catalog checks cannot verify row data, every dependency or all runtime privileges.</p>
  </section>
}
