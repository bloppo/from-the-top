import { lazy, Suspense, useEffect, useState } from 'react'
import { Network, Plus } from 'lucide-react'
import { useAuth } from './auth'
import { PageHeading } from './PageShell'
import Validation from './domain-designer/Validation'
import DomainTree from './domain-designer/DomainTree'
import ModelDialog from './domain-designer/ModelDialog'
import ModelDetails from './domain-designer/ModelDetails'
import { lineage, views } from './domain-designer/types'
import type { Draft, Editor, Model, View } from './domain-designer/types'
import { loadModels, saveModel } from './domain-designer/api'

const LivePreview = lazy(() => import('./domain-designer/LivePreview'))
const CodeGeneration = lazy(() => import('./domain-designer/CodeGeneration'))
const Documentation = lazy(() => import('./domain-designer/Documentation'))
const DiagramCanvas = lazy(() => import('./domain-designer/DiagramCanvas'))

const secondary = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50'

export default function Page8() {
  const { permissions } = useAuth()
  const canCreate = permissions.includes('designer:create')
  const canUpdate = permissions.includes('designer:update')
  const canDelete = permissions.includes('designer:delete')
  const [view, setView] = useState<View | 'hierarchy' | 'validation' | 'documentation' | 'code' | 'preview'>('hierarchy')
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
  const project = lineage(models, selected).find(m => m.kind === 'project')

  function select(model: Model) {
    setSelectedId(model.id)
    const path = lineage(models, model).map(m => m.id)
    setCollapsed(ids => ids.filter(id => !path.includes(id)))
  }

  async function save(draft: Draft) {
    if (!editor) return
    const saved = await saveModel(editor, draft)
    if (saved) {
      setModels(items => {
        const others = items.filter(m => m.id !== saved.id).map(m =>
          saved.rootFor && m.rootFor === saved.rootFor ? { ...m, rootFor: undefined, updatedAt: saved.updatedAt } : m)
        return [...others, saved].sort((a, b) => a.name.localeCompare(b.name))
      })
      if (saved.kind !== 'attribute' && saved.kind !== 'parameter') select(saved)
    } else if (editor.action === 'delete') {
      setModels(items => items.filter(m => m.id !== editor.model.id))
      setSelectedId(editor.model.parentId)
    }
    setEditor(null)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Domain Designer" description="Model domain structure, behavior and events.">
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
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Designer views">
          {Object.entries({ hierarchy: 'Hierarchy', ...views, validation: 'Validation', documentation: 'Documentation', code: 'Generate Code', preview: 'Live Preview' }).map(([key, label]) =>
            <button key={key} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 aria-pressed:bg-blue-100 aria-pressed:text-blue-900"
              aria-pressed={view === key} onClick={() => setView(key as typeof view)}>{label}</button>)}
        </div>
        {view === 'validation' ? <Validation key={project.id} project={project} models={models}
          go={model => {
            const field = model.kind === 'attribute' || model.kind === 'parameter'
            select(field ? find(model.parentId) ?? project : model)
            setView('hierarchy')
          }}
          edit={canUpdate ? model => setEditor({ action: 'edit', model }) : undefined}
        /> : view === 'preview' ? <Suspense fallback={<p>Preparing preview…</p>}>
          <LivePreview key={project.id} project={project} models={models} review={() => setView('validation')} />
        </Suspense> : view === 'code' ? <Suspense fallback={<p>Preparing TypeScript…</p>}>
          <CodeGeneration key={project.id} project={project} models={models} review={() => setView('validation')} />
        </Suspense> : view === 'documentation' ? <Suspense fallback={<p>Preparing documentation…</p>}>
          <Documentation key={project.id} project={project} models={models} />
        </Suspense> : view !== 'hierarchy' ? <Suspense fallback={<p>Loading diagram…</p>}>
          <DiagramCanvas key={project.id + view} project={project.id} view={view} models={models}
            selected={selected} select={select} setEditor={setEditor}
            canCreate={canCreate} canDelete={canDelete} canUpdate={canUpdate} />
        </Suspense> : <div className="grid items-start gap-5 lg:grid-cols-[minmax(220px,27%)_minmax(0,1fr)]">
          <DomainTree project={project} models={models} selected={selected} collapsed={collapsed} select={select}
            toggle={id => setCollapsed(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id])} />
          <ModelDetails models={models} selected={selected} select={select} setEditor={setEditor}
            canCreate={canCreate} canDelete={canDelete} canUpdate={canUpdate} />
        </div>}
      </>)}
      {editor && <ModelDialog models={models} editor={editor} onClose={() => setEditor(null)} onSave={save} />}
    </div>
  )
}
