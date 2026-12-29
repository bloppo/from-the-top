import { useEffect, useState } from 'react'
import { ChevronRight, Network, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from './auth'
import { PageHeading } from './PageShell'
import DomainTree from './domain-designer/DomainTree'
import ModelDialog from './domain-designer/ModelDialog'
import { labels } from './domain-designer/types'
import type { Draft, Editor, Model } from './domain-designer/types'
import { loadModels, saveModel } from './domain-designer/api'

const secondary = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50'
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function Page8() {
  const { permissions } = useAuth()
  const canCreate = permissions.includes('designer:create')
  const canUpdate = permissions.includes('designer:update')
  const canDelete = permissions.includes('designer:delete')
  const [models, setModels] = useState<Model[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [editor, setEditor] = useState<Editor | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, retry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loadModels(controller.signal).then(data => {
      if (controller.signal.aborted) return
      setModels(data)
      setState('ready')
    }).catch(() => {
      if (!controller.signal.aborted) setState('error')
    })
    return () => controller.abort()
  }, [attempt])

  const projects = models.filter(m => m.kind === 'project')
  const find = (id?: string) => models.find(m => m.id === id)
  const selected = find(selectedId) ?? projects[0]
  const parent = find(selected?.parentId)
  const project = selected?.kind === 'project' ? selected : parent?.kind === 'project' ? parent : find(parent?.parentId)
  const children = models.filter(m => m.parentId === selected?.id)
  const childKind = selected?.kind === 'project' ? 'domain' : 'context'

  function select(model: Model) {
    setSelectedId(model.id)
    setCollapsed(ids => ids.filter(id => id !== model.parentId && id !== model.id))
  }

  async function save(draft: Draft) {
    if (!editor) return
    const saved = await saveModel(editor, draft)
    if (saved) {
      setModels(items => [...items.filter(m => m.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)))
      select(saved)
    } else if (editor.action === 'delete') {
      setModels(items => items.filter(m => m.id !== editor.model.id))
      setSelectedId(editor.model.parentId)
    }
    setEditor(null)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Domain Designer" description="Organize your projects into domains and bounded contexts.">
        {canCreate && state === 'ready' && <button className="action-primary gap-2" onClick={() => setEditor({ action: 'create', kind: 'project' })}>
          <Plus size={16} /> New project
        </button>}
      </PageHeading>

      {state === 'loading' && <p role="status">Loading projects…</p>}
      {state === 'error' && <div className="page-card flex items-center gap-4">
        <p role="alert">Unable to load projects.</p>
        <button className={secondary} onClick={() => { setState('loading'); retry(attempt + 1) }}>Retry</button>
      </div>}
      {state === 'ready' && (!project || !selected ? (
        <section className="page-card flex min-h-72 flex-col items-center justify-center gap-3 text-center">
          <Network size={40} className="text-blue-700" />
          <h2 className="text-xl font-semibold">No projects yet</h2>
          <p className="text-sm text-slate-600">{canCreate ? 'Choose New project to start modeling your first domain.' : 'Projects will appear here when they are created.'}</p>
        </section>
      ) : <>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="designer-project" className="text-sm font-semibold">Project</label>
          <select id="designer-project" className="w-full max-w-sm rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            value={project.id} onChange={e => select(find(e.target.value)!)}>
            {projects.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
          {!canCreate && !canUpdate && !canDelete && <span className="text-sm text-slate-500">Read only</span>}
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(220px,27%)_minmax(0,1fr)]">
          <DomainTree project={project} models={models} selected={selected} collapsed={collapsed} select={select}
            toggle={id => setCollapsed(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id])} />
          <section className="page-card min-w-0 space-y-5 wrap-anywhere">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-blue-800 uppercase">{labels[selected.kind]}{selected.classification && ' · ' + selected.classification}</p>
                <h2 className="mt-1 text-2xl font-semibold">{selected.name}</h2>
                {parent && <button className="text-sm text-blue-700 hover:underline" onClick={() => select(parent)}>Back to {parent.name}</button>}
              </div>
              <div className="flex gap-2">
                {canUpdate && <button className={secondary} onClick={() => setEditor({ action: 'edit', model: selected })}><Pencil size={14} />Edit</button>}
                {canDelete && <button className={secondary + ' text-red-700 disabled:opacity-50'} disabled={!!children.length}
                  title={children.length ? 'Remove child records first' : undefined}
                  onClick={() => setEditor({ action: 'delete', model: selected })}><Trash2 size={14} />Delete</button>}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Description</h3>
              <p className="mt-1 text-sm whitespace-pre-wrap text-slate-600">{selected.description || 'No description yet.'}</p>
            </div>
            {selected.kind === 'context' ? <div>
              <h3 className="text-sm font-semibold">Responsibilities</h3>
              {selected.responsibilities ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                {selected.responsibilities.split('\n').filter(line => line.trim()).map((line, i) => <li key={i}>{line}</li>)}
              </ul> : <p className="text-sm text-slate-500">No responsibilities yet.</p>}
            </div> : <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{labels[childKind]}s ({children.length})</h3>
                {canCreate && <button className={secondary} onClick={() => setEditor({ action: 'create', kind: childKind, parent: selected })}>
                  <Plus size={15} /> New {labels[childKind].toLowerCase()}
                </button>}
              </div>
              {!children.length && <p className="text-sm text-slate-500">No {labels[childKind].toLowerCase()}s yet.</p>}
              {children.map(item => <button key={item.id} onClick={() => select(item)}
                className="flex w-full items-center gap-3 border-t border-slate-200 py-3 text-left text-sm hover:bg-blue-50">
                <span className="flex-1 font-medium">{item.name}</span>
                <span className="text-slate-500">{item.classification}</span><ChevronRight size={16} />
              </button>)}
              {canDelete && children.length > 0 && <p className="text-xs text-slate-500">Remove the {labels[childKind].toLowerCase()}s before deleting this {labels[selected.kind].toLowerCase()}.</p>}
            </div>}
            <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-200 pt-3 text-xs text-slate-500">
              <span>Created {date.format(new Date(selected.createdAt))}</span>
              <span>Updated {date.format(new Date(selected.updatedAt))}</span>
            </footer>
          </section>
        </div>
      </>)}
      {editor && <ModelDialog editor={editor} onClose={() => setEditor(null)} onSave={save} />}
    </div>
  )
}
