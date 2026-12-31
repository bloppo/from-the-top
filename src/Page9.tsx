import { lazy, Suspense, useEffect, useState } from 'react'
import { useAuth } from './auth'
import { PageHeading } from './PageShell'
import { request } from './er-designer/api'
import { button, input, type Actions, type DesignerView, type Editor, type Model } from './er-designer/types'
import ModelDialog from './er-designer/ModelDialog'
import { editDiagram } from './er-designer/TableDialog'
import ColumnDialog from './er-designer/ColumnDialog'
import RelationshipDialog from './er-designer/RelationshipDialog'
import ERToolbar from './er-designer/ERToolbar'
import ValidationPanel from './er-designer/ValidationPanel'
import SQLPreview from './er-designer/SQLPreview'
import { generateSQL } from './er-designer/sqlGenerator'

const CodeGeneration = lazy(() => import('./er-designer/CodeGeneration'))
const DataDictionary = lazy(() => import('./er-designer/DataDictionary'))
const Documentation = lazy(() => import('./er-designer/Documentation'))
const ERCanvas = lazy(() => import('./er-designer/ERCanvas'))
const ImportDialog = lazy(() => import('./er-designer/ImportDialog'))
const ModelImportDialog = lazy(() => import('./er-designer/ModelImportDialog'))
const DomainImportDialog = lazy(() => import('./er-designer/DomainImportDialog'))
const CompareDialog = lazy(() => import('./er-designer/CompareDialog'))
const DeploymentDialog = lazy(() => import('./er-designer/DeploymentDialog'))
const DeploymentHistoryDialog = lazy(() => import('./er-designer/DeploymentHistoryDialog'))
const HistoryDialog = lazy(() => import('./er-designer/HistoryDialog'))

export default function Page9() {
  const { permissions } = useAuth()
  const [importing, setImporting] = useState(false)
  const [copyMode, setCopyMode] = useState<'import' | 'duplicate' | 'domain' | null>(null)
  const [comparing, setComparing] = useState(false)
  const [planning, setPlanning] = useState(false)
  const [showDeployments, setShowDeployments] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [view, setView] = useState<DesignerView>('Diagram')
  const canImport = permissions.includes('erd:create') && permissions.includes('erd:import')
  const canImportDomain = canImport && permissions.includes('designer:read')
  const canDeploy = canImport && permissions.includes('erd:deploy')
  const [models, setModels] = useState<Model[]>([])
  const [selected, select] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const model = models.find(m => m.id === selected) ?? models[0]
  const [report, setReport] = useState<{ model: Model, preview: boolean } | null>(null)
  const [focus, setFocus] = useState<{ model: Model, id: string } | null>(null)
  const result = model && report?.model === model ? generateSQL(model) : null

  useEffect(() => {
    const controller = new AbortController()
    request<Model[]>('GET', '', undefined, controller.signal).then(rows => {
      if (!controller.signal.aborted) setModels(rows)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Unable to load ER models.')
    }).finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [attempt])

  async function persist(method: 'POST' | 'PUT' | 'DELETE', data: Partial<Model>) {
    if (busy) return
    if (method === 'PUT' && JSON.stringify(data) === JSON.stringify(model)) {
      setEditor(null)
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await request<Model | null>(method, method === 'POST' ? '' : model.id, data)
      if (!result) {
        setModels(models.filter(m => m.id !== model.id))
        select('')
      } else {
        setModels(method === 'POST' ? [...models, result] : models.map(m => m.id === result.id ? result : m))
        select(result.id)
      }
      setEditor(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save diagram.')
    } finally {
      setBusy(false)
    }
  }

  function acceptCopy(value: Model) {
    setModels(current => [...current, value])
    select(value.id)
    setView('Diagram')
    setError('')
    setCopyMode(null)
  }

  const actions: Actions = {
    create: permissions.includes('erd:create'),
    update: permissions.includes('erd:update'),
    remove: permissions.includes('erd:delete'),
    edit: value => { setError(''); setEditor(value) },
    save: value => void persist('PUT', value),
  }
  const labels = new Map(model?.tables.flatMap(t => t.columns.map(c => [c.id, t.name + '.' + c.name] as const)))
  const title = editor?.kind === 'model' ? (editor.rename ? 'Edit model' : 'New model')
    : editor?.kind === 'column' ? (editor.column ? 'Edit column' : 'Add column')
    : editor?.kind === 'link' ? (editor.link.id ? 'Edit relationship' : 'New relationship')
    : editor?.table ? 'Edit table' : 'New table'

  return <div className="flex flex-col gap-4">
    <PageHeading title="ER Designer" description="Model tables, keys and relationships. Changes save automatically.">
      {actions.create && <button className={button} disabled={busy} onClick={() => actions.edit({ kind: 'model' })}>New model</button>}
    </PageHeading>
    {error && !editor && <div role="alert" className="text-red-700">{error} <button className={button} onClick={() => {
      setBusy(true); setError(''); retry(attempt + 1)
    }}>Reload</button></div>}
    <section inert={busy} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
        <select id="er-model" aria-label="Model" value={model?.id ?? ''} className={input + ' max-w-60'} onChange={e => { select(e.target.value); setError('') }}>
          {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        {canImport && <button className={button} onClick={() => setImporting(true)}>Import SQL</button>}
        {canImport && <button className={button} onClick={() => setCopyMode('import')}>Import Model</button>}
        {canImportDomain && <button className={button} onClick={() => setCopyMode('domain')}>Import Domain</button>}
        {!model && canDeploy && <button className={button} onClick={() => setShowDeployments(true)}>Deployment History</button>}
        {model && <ERToolbar model={model} actions={actions} view={view} show={setView}
          models={models} duplicate={() => setCopyMode('duplicate')}
          plan={canImport ? () => setPlanning(true) : undefined}
          deployments={canDeploy ? () => setShowDeployments(true) : undefined}
          history={() => setShowHistory(true)} compare={() => setComparing(true)} inspect={preview => {
          if (!preview) setView('Diagram')
          setFocus(null)
          setReport(!preview && result ? null : { model, preview })
        }} deleteModel={() => {
          if (window.confirm('Permanently delete ' + model.name + ', its tables, relationships and entire version history?')) void persist('DELETE', { revision: model.revision })
        }}/>}
        {busy && <span role="status">{model ? 'Saving…' : 'Loading…'}</span>}
      </div>
      {result && <ValidationPanel issues={result.issues} focus={id => { setView('Diagram'); setFocus({ model, id }) }}/>}
      {result?.sql && report?.preview && <SQLPreview name={model.name} sql={result.sql}
        close={() => setReport({ model, preview: false })}/>}
      {model && view !== 'Diagram' ? <Suspense fallback="Loading view…">
        {view === 'Code' ? <CodeGeneration key={model.id} model={model}
          applicationModels={permissions.includes('designer:read') ? models : undefined}/> :
          view === 'Dictionary' ? <DataDictionary key={model.id} model={model} actions={actions}/> :
          <Documentation model={model} actions={actions}/>}
      </Suspense> : model?.tables.length ? <>
        <div className="h-[max(400px,calc(100dvh-20rem))] bg-slate-50">
          <Suspense fallback="Loading diagram…">
            <ERCanvas key={model.id + ':' + model.tables.length} model={model} actions={actions}
              focus={focus?.model === model ? focus : null}/>
          </Suspense>
        </div>
        <div className="border-t border-slate-200 p-3 text-sm text-slate-600">
          <p>PK Primary key · FK Foreign key · UQ Unique{actions.create && ' · Drag from a key on the right to a column on the left.'}</p>
          {model.relationships.map(link => <div className="mt-2 flex gap-3" key={link.id}>
            <button className="break-all enabled:text-blue-800 enabled:hover:underline" disabled={!actions.update}
              onClick={() => actions.edit({ kind: 'link', link })}>{labels.get(link.source)} → {labels.get(link.target)} ({link.cardinality})</button>
            {actions.remove && <button className="text-red-700" onClick={() => {
              if (window.confirm('Remove this relationship?')) actions.save({ ...model, relationships: model.relationships.filter(l => l !== link) })
            }}>Remove</button>}
          </div>)}
        </div>
      </> : !busy && <p className="p-16 text-center text-slate-500">{model ? 'No tables yet.' : 'No models available.'}</p>}
    </section>
    {model && showHistory && <Suspense fallback="Loading history…">
      <HistoryDialog model={model} permissions={permissions} close={() => setShowHistory(false)} saved={value => {
        setModels(current => value.id === model.id ? current.map(m => m.id === value.id ? value : m) : [...current, value])
        select(value.id)
        setError('')
        setShowHistory(false)
      }}/>
    </Suspense>}
    {model && comparing && <Suspense fallback="Loading comparison…">
      <CompareDialog target={model} models={models} canImport={canImport} close={() => setComparing(false)}/>
    </Suspense>}
    {canImport && importing && <Suspense fallback="Loading import tools…">
      <ImportDialog close={() => setImporting(false)} saved={value => {
        setModels(current => [...current, value])
        select(value.id)
        setError('')
        setImporting(false)
      }}/>
    </Suspense>}
    {model && canImport && planning && <Suspense fallback="Loading deployment planner…">
      <DeploymentDialog model={model} canDeploy={canDeploy} close={() => setPlanning(false)}/>
    </Suspense>}
    {canDeploy && showDeployments && <Suspense fallback="Loading deployment history…">
      <DeploymentHistoryDialog close={() => setShowDeployments(false)}/>
    </Suspense>}
    {copyMode === 'domain' && canImportDomain && <Suspense fallback="Loading domain import…">
      <DomainImportDialog models={models} close={() => setCopyMode(null)} saved={acceptCopy}/>
    </Suspense>}
    {((copyMode === 'import' && canImport) || (copyMode === 'duplicate' && model && actions.create)) &&
      <Suspense fallback="Loading model preview…">
        <ModelImportDialog models={models} source={copyMode === 'duplicate' ? model : undefined}
          close={() => setCopyMode(null)} saved={acceptCopy}/>
      </Suspense>}
    {editor && <ModelDialog title={title} error={error} busy={busy} close={() => { setError(''); setEditor(null) }}
      name={editor.kind === 'link' ? undefined : editor.kind === 'model' ? (editor.rename ? model.name : '')
        : editor.kind === 'column' ? editor.column?.name ?? '' : editor.table?.name ?? ''}
      description={editor.kind === 'link' ? editor.link.description : editor.kind === 'model' ? (editor.rename ? model.description : '')
        : editor.kind === 'column' ? editor.column?.description : editor.table?.description}
      submit={data => {
        const description = (data.get('description') as string).trim()
        if (editor.kind === 'model' && !editor.rename) void persist('POST', { name: (data.get('name') as string).trim(), ...(description ? { description } : {}) })
        else actions.save(editDiagram(model, editor, data))
      }}>
      {editor.kind === 'column' && <ColumnDialog column={editor.column}/>}
      {editor.kind === 'link' && <RelationshipDialog model={model} link={editor.link}/>}
    </ModelDialog>}
  </div>
}
