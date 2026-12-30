import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { request } from './api'
import { button, input, type Model, type Version } from './types'
import SnapshotDialog from './SnapshotDialog'
import VersionPreview from './VersionPreview'

type Props = { model: Model, permissions: string[], close: () => void, saved: (model: Model) => void }

function elementIds(model: Model) {
  return new Set([...model.tables, ...model.tables.flatMap(t => t.columns), ...model.relationships].map(t => t.id))
}

export default function HistoryDialog({ model, permissions, close, saved }: Props) {
  const path = model.id + '/history'
  const [versions, setVersions] = useState<Version[]>([])
  const [selected, setSelected] = useState<Model | null>(null)
  const [base, setBase] = useState(model)
  const [form, setForm] = useState<'snapshot' | 'duplicate' | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const canEdit = permissions.includes('erd:update')
  const canCreate = permissions.includes('erd:create')
  const version = versions.find(v => v.revision === selected?.revision)
  const stale = versions.length > 0 && versions[0].revision !== model.revision
  const currentIds = elementIds(model)
  const priorIds = selected && elementIds(selected)
  const denied = priorIds && ((!canCreate && [...priorIds].some(id => !currentIds.has(id))) ||
    (!permissions.includes('erd:delete') && [...currentIds].some(id => !priorIds.has(id))))

  useEffect(() => {
    const controller = new AbortController()
    request<Version[]>('GET', path, undefined, controller.signal).then(rows => {
      if (!controller.signal.aborted) setVersions(rows)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Unable to load version history.')
    }).finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [path])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'History action failed.')
    } finally { setBusy(false) }
  }

  function load(revision: number, compare = false) {
    void run(async () => {
      const data = revision === model.revision ? model : await request<Model>('GET', path + '/' + revision)
      if (compare) setBase(data)
      else setSelected(data)
    })
  }

  function restore() {
    if (!selected || !window.confirm('Restore v' + selected.revision + ' as a new version? The current diagram will remain in history.')) return
    void run(async () => saved(await request<Model>('POST', path + '/' + selected.revision + '/restore', { revision: model.revision })))
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
      <DialogTitle>{form === 'snapshot' ? 'New snapshot' : form === 'duplicate' ? 'Duplicate version' : 'Version history'}</DialogTitle>
      <DialogDescription>{model.name} · Current v{model.revision} · History is shared with model readers.</DialogDescription>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {stale && <p role="alert">This diagram changed. Reload the page before saving or restoring.</p>}
      {busy && <span role="status">Working…</span>}
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        {form ? <SnapshotDialog duplicate={form === 'duplicate'} cancel={() => { setForm(null); setError('') }}
          save={(name, notes) => void run(async () => {
            const result = form === 'snapshot'
              ? await request<Model>('POST', path, { revision: model.revision, label: name, notes })
              : await request<Model>('POST', path + '/' + selected?.revision + '/duplicate', { name })
            saved(result)
          })}/> : selected ? <>
          <div className="flex flex-wrap gap-2">
            <button className={button} onClick={() => { setSelected(null); setBase(model); setError('') }}>All versions</button>
            {canCreate && <button className={button} onClick={() => setForm('duplicate')}>Duplicate</button>}
            {canEdit && selected.revision !== model.revision && !stale &&
              <button className={button} disabled={!!denied || base !== model} onClick={restore}>Restore version</button>}
          </div>
          <label className="text-sm">Compare from<select className={input} value={base.revision} onChange={e => load(Number(e.target.value), true)}>
            {versions.map(v => <option key={v.revision} value={v.revision}>v{v.revision} {v.revision === model.revision ? '(current)' : v.label || v.description}</option>)}
          </select></label>
          {base !== model && <p className="text-sm">Select the current version to preview a restore.</p>}
          {denied && canEdit && <p className="text-sm">Restoring these changes requires additional create or delete permissions.</p>}
          {version?.notes && <p className="whitespace-pre-wrap">{version.notes}</p>}
          <VersionPreview from={base} to={selected}/>
        </> : <>
          {canEdit && !stale && <button className={button + ' justify-self-end'} onClick={() => setForm('snapshot')}>New snapshot</button>}
          {!busy && !versions.length && !error && <p>No versions available.</p>}
          {versions.map(v => <button key={v.revision} className="rounded-lg border p-3 text-left text-sm hover:bg-blue-50" onClick={() => load(v.revision)}>
            <strong className="block text-blue-900">v{v.revision} · {v.label || v.description}</strong>
            <span>{v.actor} · {new Date(v.createdAt).toLocaleString()}</span>
            {v.notes && <span className="block truncate text-slate-600">{v.notes}</span>}
          </button>)}
        </>}
      </fieldset>
    </DialogContent>
  </Dialog>
}
