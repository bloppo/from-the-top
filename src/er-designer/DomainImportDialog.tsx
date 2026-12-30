import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { loadModels } from '../domain-designer/api'
import type { Model as DomainRecord } from '../domain-designer/types'
import { request } from './api'
import { importDomain, projectContexts } from './domainImport'
import DomainImportPreview from './DomainImportPreview'
import { button, input, type Model } from './types'

type Props = { models: Model[], close: () => void, saved: (model: Model) => void }

export default function DomainImportDialog({ models, close, saved }: Props) {
  const [records, setRecords] = useState<DomainRecord[] | null>(null)
  const [projectId, setProject] = useState('')
  const [contextId, setContext] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loadModels(controller.signal).then(data => {
      if (!controller.signal.aborted) setRecords(data)
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load domain projects.')
    })
    return () => controller.abort()
  }, [attempt])

  const projects = records?.filter(r => r.kind === 'project') ?? []
  const contexts = records && projectId ? projectContexts(records, projectId) : []
  const preview = useMemo(() => records && projectId ? importDomain(records, projectId, contextId) : null,
    [records, projectId, contextId])
  const conflict = models.some(m => m.name.toLowerCase() === name.trim().toLowerCase())
  const ready = preview && !preview.errors.length && name.trim() && !conflict && !busy

  function choose(project: string, context: string) {
    setProject(project)
    setContext(context)
    setError('')
    setName((records?.find(r => r.id === (context || project))?.name ?? '').slice(0, 80))
  }

  async function save() {
    if (!ready || !preview) return
    const { tables, relationships, description } = preview.model
    setBusy(true)
    setError('')
    try {
      saved(await request<Model>('POST', 'import', { name: name.trim(), description, tables, relationships }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import the domain.')
    } finally { setBusy(false) }
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogTitle>Import Domain</DialogTitle>
      <DialogDescription>Create an independent ER model from entity attributes. Value objects become embedded columns.
        Only explicit entity references create relationships. Later domain edits won’t sync.</DialogDescription>
      {!records && !error && <p role="status">Loading domain projects…</p>}
      {records && !projects.length && <p>No projects available. Create a project in Domain Designer first.</p>}
      <fieldset className="grid min-w-0 gap-4 text-sm" disabled={busy}>
        {!!projects.length && <label>Domain project
          <select className={input} value={projectId} onChange={e => choose(e.target.value, '')}>
            <option value="">Choose a project</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>}
        {preview && <>
          <label>Bounded context
            <select className={input} value={contextId} onChange={e => choose(projectId, e.target.value)}>
              <option value="">All bounded contexts</option>
              {contexts.map(c => <option key={c.id} value={c.id}>
                {records?.find(r => r.id === c.parentId)?.name} / {c.name}
              </option>)}
            </select>
          </label>
          <label>New ER model name<input className={input} maxLength={80} value={name}
            onChange={e => { setName(e.target.value); setError('') }}/></label>
          {conflict && <p role="alert" className="text-red-700">Model name already exists. Choose another name.</p>}
          <DomainImportPreview result={preview}/>
        </>}
        {error && <p role="alert" className="text-red-700">{error} {!records &&
          <button className={button} onClick={() => { setError(''); retry(attempt + 1) }}>Retry</button>}</p>}
        <div className="flex justify-end gap-2">
          <button className={button} onClick={close}>Cancel</button>
          <button className={button} disabled={!ready} onClick={() => void save()}>{busy ? 'Creating…' : 'Create ER model'}</button>
        </div>
      </fieldset>
    </DialogContent>
  </Dialog>
}
