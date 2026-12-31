import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { request, type DeploymentReview } from './api'
import DeploymentConfirmation from './DeploymentConfirmation'
import { button, input, type Model } from './types'
import { planDeployment, type DeploymentPlan, type Snapshot } from './deploymentPlanner'
import DeploymentSummary from './DeploymentSummary'
import SchemaDiffPanel from './SchemaDiffPanel'
import MigrationPreview from './MigrationPreview'
import { generateMigration } from './migrationGenerator'

type Props = { model: Model, close: () => void, canDeploy?: boolean }

export default function DeploymentDialog({ model, close, canDeploy = false }: Props) {
  const [review, setReview] = useState<DeploymentReview | null>(null)
  const [notice, setNotice] = useState('')
  const [schemas, setSchemas] = useState<string[]>([])
  const [schema, setSchema] = useState('')
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [selected, setSelected] = useState(new Set<number>())
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const sql = plan && generateMigration(plan.diff, selected)

  useEffect(() => {
    const controller = new AbortController()
    request<string[]>('GET', 'deployment/schemas', undefined, controller.signal).then(names => {
      if (controller.signal.aborted) return
      setSchemas(names)
      if (!names.length) setError('No accessible PostgreSQL schemas.')
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason.message)
    }).finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [attempt])

  function clear() {
    setReview(null)
    setNotice('')
    setError('')
    setPlan(null)
    setSelected(new Set())
  }

  async function check() {
    clear()
    setBusy(true)
    try {
      const snapshot = await request<Snapshot>('POST', 'deployment/check', { schema, tables: model.tables.map(t => t.name) })
      setPlan(planDeployment(model, schema, snapshot))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Readiness check failed.')
    } finally { setBusy(false) }
  }

  async function prepare() {
    setBusy(true)
    setError('')
    try {
      setReview(await request<DeploymentReview>('POST', 'deployment/prepare', {
        modelId: model.id, revision: model.revision, schema,
      }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to prepare deployment.')
    } finally { setBusy(false) }
  }

  if (review && canDeploy) return <DeploymentConfirmation model={model} schema={schema} review={review}
    back={clear} done={message => { clear(); setNotice(message) }}/>
  if (preview && sql) return <MigrationPreview name={model.name} sql={sql} close={() => setPreview(false)}/>
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
      <DialogTitle>Plan deployment · {model.name} v{model.revision}</DialogTitle>
      <DialogDescription>Compare the entire target schema with this model. This read-only check never applies changes.</DialogDescription>
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="min-w-40 flex-1">Target schema
          <select className={input} disabled={busy} value={schema} onChange={e => { clear(); setSchema(e.target.value) }}>
            <option value="">Choose a schema</option>
            {schemas.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <button className={button} disabled={busy || !schema || !model.tables.length} onClick={() => void check()}>Check readiness</button>
        <button className={button} disabled={busy} onClick={() => {
          clear(); setSchema(''); setSchemas([]); setBusy(true); retry(attempt + 1)
        }}>Refresh schemas</button>
      </div>
      {busy && <p role="status">Reading PostgreSQL catalog…</p>}
      {notice && <p role="status" className="text-emerald-800">{notice}</p>}
      {!model.tables.length && <p>Add a table before planning a deployment.</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {plan && <>
        <DeploymentSummary plan={plan}/>
        <SchemaDiffPanel diff={plan.diff} selected={selected} toggle={i => {
          const next = new Set(selected)
          if (next.has(i)) next.delete(i)
          else next.add(i)
          setSelected(next)
        }}/>
        {sql && sql.startsWith('-- Partial') && <p className="text-sm text-amber-900">Partial SQL preview. Some changes are omitted.</p>}
      </>}
      <div className="flex justify-end gap-2">
        <button className={button} onClick={close}>Close</button>
        <button className={button} disabled={busy || !sql} onClick={() => setPreview(true)}>Preview SQL</button>
        {canDeploy && plan && <button className={button}
          disabled={busy || plan.status === 'Blocked' || !plan.diff.changes.length}
          onClick={() => void prepare()}>Review deployment</button>}
      </div>
    </DialogContent>
  </Dialog>
}
