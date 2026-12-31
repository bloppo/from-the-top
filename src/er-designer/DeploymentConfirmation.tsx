import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { request, type DeploymentReview } from './api'
import { button, input, type Model } from './types'

type Props = {
  model: Model, schema: string, review: DeploymentReview, back: () => void, done: (message: string) => void
}

export default function DeploymentConfirmation({ model, schema, review, back, done }: Props) {
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = confirmation === schema && !busy && !error

  async function execute() {
    if (!ready) return
    setBusy(true)
    try {
      const result = await request<{ statementCount: number }>('POST', 'deployment/execute', {
        modelId: model.id, revision: model.revision, schema, confirmation,
        token: review.token, expiresAt: review.expiresAt,
      })
      done('Deployment committed to ' + review.database + ' / ' + schema + '. Statements applied: ' + result.statementCount + '.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Check the live schema before retrying.')
    } finally { setBusy(false) }
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) back() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
      <DialogTitle>Confirm deployment</DialogTitle>
      <DialogDescription>{model.name} v{model.revision} → {review.database} / {schema}.
        Review expires at {new Date(review.expiresAt).toLocaleTimeString()}.</DialogDescription>
      <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
        This will change the live database. Only the statements shown below will run in one transaction.
        Tables outside this model will be left alone. A successful commit cannot be undone here.
      </p>
      <textarea aria-label="Deployment SQL" readOnly wrap="off" spellCheck={false}
        className="h-56 w-full rounded-md bg-slate-900 p-3 font-mono text-sm text-sky-100"
        value={review.statements.map(sql => sql + ';').join('\n\n')}/>
      <label className="text-sm">Type <strong>{schema}</strong> to confirm
        <input className={input} autoComplete="off" disabled={busy || !!error} value={confirmation}
          onChange={e => setConfirmation(e.target.value)}/>
      </label>
      {error && <p role="alert" className="text-red-800">{error} Recheck readiness before retrying.</p>}
      <div className="flex justify-end gap-2">
        <button className={button} disabled={busy} onClick={back}>Back to planner</button>
        <button className="rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          disabled={!ready} onClick={() => void execute()}>{busy ? 'Deploying…' : 'Deploy now'}</button>
      </div>
    </DialogContent>
  </Dialog>
}
