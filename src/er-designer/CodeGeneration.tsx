import { lazy, Suspense, useMemo, useState } from 'react'
import { generateProject } from './projectGenerator'
import { downloadProject } from './projectExport'
import { button } from './types'
import { generateTypeScript } from './typescriptGenerator'
import { generateRepositories } from './repositoryGenerator'
import { generationModes, type GenerationMode } from './codeGenerationTypes'
import { generateAPIs } from './apiGenerator'
import { generateOpenAPI } from './openApiGenerator'
import { generateReact } from './reactGenerator'
import CodePreview from './CodePreview'
import type { Model } from './types'

const LivePreview = lazy(() => import('./LivePreview'))

const ApplicationGeneratorDialog = lazy(() => import('./ApplicationGeneratorDialog'))

export default function CodeGeneration({ model, applicationModels }: { model: Model, applicationModels?: Model[] }) {
  const [application, showApplication] = useState(false)
  const [preview, showPreview] = useState(false)
  const project = useMemo(() => generateProject(model), [model])
  const blocked = project.errors.length > 0
  const [mode, setMode] = useState<GenerationMode>('TypeScript Types')
  const files = useMemo(() => {
    switch (mode) {
      case 'React Frontend': return generateReact(model)
      case 'REST APIs': return generateAPIs(model)
      case 'OpenAPI': return generateOpenAPI(model)
      case 'Repositories': return generateRepositories(model)
      default: return generateTypeScript(model)
    }
  }, [model, mode])
  const [selected, select] = useState('')
  const [part, setPart] = useState('Page')
  const tables = files.filter(f => !f.part || f.part === 'Page')
  const table = tables.find(f => f.tableId === selected) ?? tables[0]
  const parts = files.filter(f => f.tableId === table?.tableId)
  const file = parts.find(f => f.part === part) ?? table
  if (preview && !blocked) return <Suspense fallback="Loading preview…">
    <LivePreview model={model} close={() => showPreview(false)}/>
  </Suspense>
  return <section className="space-y-4 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <button className={button} disabled={blocked} onClick={() => showPreview(true)}>Live Preview</button>
      <button className={button} disabled={blocked} onClick={() => downloadProject(project)}>Download Project ZIP</button>
      {applicationModels && <button className={button} onClick={() => showApplication(true)}>Generate Application</button>}
      {applicationModels && application && <Suspense fallback="Loading generator…">
        <ApplicationGeneratorDialog model={model} models={applicationModels} close={() => showApplication(false)}/>
      </Suspense>}
      {!!project.warnings.length && <details className="text-sm text-amber-800">
        <summary>Project warnings ({project.warnings.length})</summary>
        {project.warnings.map(message => <p key={message}>{message}</p>)}
      </details>}
    </div>
    {blocked && <div role="alert" className="text-sm text-red-700">
      {project.errors.map((message, i) => <p key={i}>{message}</p>)}
    </div>}
    <header>
      <h2 className="text-lg font-semibold">TypeScript · {model.name} v{model.revision}</h2>
      <div className="my-2 inline-flex flex-wrap rounded-lg bg-blue-50 p-1">
        {generationModes.map(label =>
          <button key={label} aria-pressed={mode === label} onClick={() => setMode(label)}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-blue-900 aria-pressed:bg-blue-800 aria-pressed:text-white">{label}</button>)}
      </div>
      <p className="text-sm text-slate-600">{mode === 'React Frontend'
        ? 'Save the page, form, API client and matching TypeScript types together. The preview never contacts the generated API.'
        : mode === 'REST APIs'
        ? 'Express routes require authentication, permission middleware and a matching repository. Preview only.'
        : mode === 'OpenAPI' ? 'OpenAPI 3.1 JSON for the selected table. Review routes and permission names before integration.'
        : mode === 'Repositories'
        ? 'PostgreSQL repositories use a pg pool or client. Save each repository beside its matching types file. Preview only.'
        : 'Each table exports row, create and update types. Dates, decimals and large integers use strings for JSON transport.'}</p>
    </header>
    {file ? <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="max-h-60 overflow-y-auto lg:max-h-[60vh]">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tables ({tables.length})</h3>
        <div className="grid gap-1">
          {tables.map(item => <button key={item.tableId} aria-pressed={item === table} onClick={() => select(item.tableId)}
            className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-blue-50 aria-pressed:bg-blue-100 aria-pressed:font-semibold aria-pressed:text-blue-900">
            <span className="break-all">{item.tableName}</span>
            {item.warnings.length > 0 && <span className="rounded bg-amber-100 px-2 text-amber-900" title="Warnings">{item.warnings.length}</span>}
          </button>)}
        </div>
      </div>
      <div className="min-w-0 space-y-2">
        {parts.length > 1 && <div className="flex flex-wrap gap-2">
          {parts.map(p => <button key={p.filename} aria-pressed={p === file} onClick={() => setPart(p.part!)}
            className="rounded-md border border-blue-200 px-3 py-1.5 text-sm text-blue-900 aria-pressed:bg-blue-800 aria-pressed:text-white">{p.part}</button>)}
        </div>}
        <CodePreview key={file.filename + ':' + model.revision} file={file} mode={mode}/>
      </div>
    </div> : <p className="rounded-lg bg-slate-50 p-8 text-center text-slate-600">Add a table to generate TypeScript.</p>}
  </section>
}
