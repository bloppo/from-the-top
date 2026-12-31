import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { loadModels } from '../domain-designer/api'
import type { Model as DomainRecord } from '../domain-designer/types'
import { projectContexts } from './domainImport'
import { button, input, type Model } from './types'
import { generateApplication } from './applicationGenerator'
import { downloadProject } from './projectExport'
import ApplicationMappingPreview from './ApplicationMappingPreview'

type Props = { model: Model, models: Model[], close: () => void }

export default function ApplicationGeneratorDialog({ model, models, close }: Props) {
  const [records, setRecords] = useState<DomainRecord[] | null>(null)
  const [projectId, selectProject] = useState('')
  const [contextId, selectContext] = useState('')
  const [schema, selectSchema] = useState(model.id)
  const [name, setName] = useState('')
  const [behaviors, setBehaviors] = useState(true)
  const [tests, setTests] = useState(true)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    loadModels(controller.signal).then(data => {
      if (!controller.signal.aborted) setRecords(data)
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message || 'Cannot load domain projects.') })
    return () => controller.abort()
  }, [attempt])

  const projects = records?.filter(r => r.kind === 'project') ?? []
  const project = projects.find(p => p.id === projectId)
  const contexts = records && project ? projectContexts(records, project.id) : []
  const result = useMemo(() => {
    const selected = records?.find(r => r.kind === 'project' && r.id === projectId)
    const saved = models.find(m => m.id === schema)
    if (!records || !selected || (schema && !saved)) return null
    return generateApplication(records, selected, saved, { contextId, name, behaviors, tests })
  }, [records, projectId, schema, models, contextId, name, behaviors, tests])

  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
      <DialogTitle>Generate Application</DialogTitle>
      <DialogDescription>Combine domain classes with a PostgreSQL schema, Express API and React frontend.
        This export leaves both models unchanged.</DialogDescription>
      {error ? <p role="alert" className="text-red-800">{error} <button className={button}
        onClick={() => { setError(''); retry(attempt + 1) }}>Retry</button></p> :
        !records ? <p role="status">Loading domain projects…</p> :
        !projects.length ? <p>Create a project in Domain Designer first.</p> : <>
          <div className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
            <label>Domain project<select className={input} value={projectId} onChange={e => {
              const id = e.target.value
              selectProject(id)
              selectContext('')
              setName(projects.find(p => p.id === id)?.name.slice(0, 80) ?? '')
            }}>
              <option value="">Choose a project</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></label>
            <label>Bounded context<select className={input} value={contextId} disabled={!project}
              onChange={e => selectContext(e.target.value)}>
              <option value="">All bounded contexts</option>
              {contexts.map(c => <option key={c.id} value={c.id}>
                {records.find(r => r.id === c.parentId)?.name} / {c.name}
              </option>)}
            </select></label>
            <label>ER model<select className={input} value={schema} onChange={e => selectSchema(e.target.value)}>
              <option value="">Derive from domain (temporary)</option>
              {models.map(m => <option key={m.id} value={m.id}>{m.name} v{m.revision}</option>)}
            </select></label>
            <label>Application name<input className={input} maxLength={80} value={name}
              onChange={e => setName(e.target.value)}/></label>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label><input type="checkbox" checked={behaviors} onChange={e => setBehaviors(e.target.checked)}/> Commands, events and business logic stubs</label>
            <label><input type="checkbox" checked={tests} onChange={e => setTests(e.target.checked)}/> Mapping tests</label>
          </div>
          {behaviors && <p className="text-sm text-amber-900">Handlers, rules and behaviors need implementation. CRUD works independently.</p>}
          {result && <ApplicationMappingPreview result={result}/>}
        </>}
      <div className="flex flex-wrap justify-end gap-2">
        <button className={button} onClick={close}>Cancel</button>
        <button className="rounded-md bg-blue-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          disabled={!result || !!result.errors.length}
          onClick={() => { if (result) downloadProject(result, 'generated-application') }}>Download Application ZIP</button>
      </div>
    </DialogContent>
  </Dialog>
}
