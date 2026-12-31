import { useEffect, useState } from 'react'
import { request, type DeploymentRecord } from './api'
import SchemaDrift from './SchemaDrift'
import { button } from './types'

export default function DeploymentDetails({ id, back }: { id: string, back: () => void }) {
  const [run, setRun] = useState<DeploymentRecord | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    request<DeploymentRecord>('GET', 'deployment/runs/' + encodeURIComponent(id), undefined, controller.signal)
      .then(data => { if (!controller.signal.aborted) setRun(data) })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message) })
    return () => controller.abort()
  }, [id])

  return <div className="min-w-0 space-y-3 text-sm">
    <button className={button} onClick={back}>Back to history</button>
    {error ? <p role="alert" className="text-red-800">{error}</p> :
      !run ? <p role="status">Loading deployment…</p> : <>
        <h3 className="text-lg font-semibold">{run.modelName || run.modelId || 'Deployment'} · {run.outcome}</h3>
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-blue-50 p-3 sm:grid-cols-4">
          {Object.entries({
            Target: run.database + ' / ' + (run.schema ?? '—'), Revision: run.revision,
            User: run.actor, Recorded: new Date(run.recordedAt).toLocaleString(),
            Duration: run.durationMs == null ? null : run.durationMs + ' ms',
            Statements: run.statementCount, 'Model ID': run.modelId, 'Deployment ID': run.id,
          }).map(([key, value]) => <div key={key}>
            <dt className="text-xs text-slate-600">{key}</dt><dd className="break-words font-medium">{value ?? '—'}</dd>
          </div>)}
        </dl>
        {run.outcome === 'unknown' && <p className="font-semibold text-amber-900">Commit unconfirmed. Verify the database before retrying.</p>}
        {run.errorMessage && <p className="text-red-800">{run.errorMessage}</p>}
        <h4 className="font-semibold">{run.outcome === 'committed' ? 'Executed SQL' : 'Attempted SQL'}</h4>
        {run.statements?.length ? <textarea readOnly aria-label="Historical SQL" wrap="off" spellCheck={false}
          className="h-48 w-full rounded-lg bg-slate-900 p-3 font-mono text-sky-100"
          value={run.statements.map(s => s + ';').join('\n\n')}/> :
          <p>{run.statements ? 'No statements were attempted.' : 'Older audit record. SQL and schema snapshot unavailable.'}</p>}
        {run.schema && <SchemaDrift id={run.id}/>}
      </>}
  </div>
}
