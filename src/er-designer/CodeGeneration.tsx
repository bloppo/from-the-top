import { useMemo, useState } from 'react'
import { generateTypeScript } from './typescriptGenerator'
import { generateRepositories } from './repositoryGenerator'
import { generationModes, type GenerationMode } from './codeGenerationTypes'
import { generateAPIs } from './apiGenerator'
import { generateOpenAPI } from './openApiGenerator'
import CodePreview from './CodePreview'
import type { Model } from './types'

export default function CodeGeneration({ model }: { model: Model }) {
  const [mode, setMode] = useState<GenerationMode>('TypeScript Types')
  const files = useMemo(() => {
    switch (mode) {
      case 'REST APIs': return generateAPIs(model)
      case 'OpenAPI': return generateOpenAPI(model)
      case 'Repositories': return generateRepositories(model)
      default: return generateTypeScript(model)
    }
  }, [model, mode])
  const [selected, select] = useState('')
  const file = files.find(f => f.tableId === selected) ?? files[0]
  return <section className="space-y-4 p-4">
    <header>
      <h2 className="text-lg font-semibold">TypeScript · {model.name} v{model.revision}</h2>
      <div className="my-2 inline-flex flex-wrap rounded-lg bg-blue-50 p-1">
        {generationModes.map(label =>
          <button key={label} aria-pressed={mode === label} onClick={() => setMode(label)}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-blue-900 aria-pressed:bg-blue-800 aria-pressed:text-white">{label}</button>)}
      </div>
      <p className="text-sm text-slate-600">{mode === 'REST APIs'
        ? 'Express routes require authentication, permission middleware and a matching repository. Preview only.'
        : mode === 'OpenAPI' ? 'OpenAPI 3.1 JSON for the selected table. Review routes and permission names before integration.'
        : mode === 'Repositories'
        ? 'PostgreSQL repositories use a pg pool or client. Save each repository beside its matching types file. Preview only.'
        : 'Each table exports row, create and update types. Dates, decimals and large integers use strings for JSON transport.'}</p>
    </header>
    {file ? <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="max-h-60 overflow-y-auto lg:max-h-[60vh]">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tables ({files.length})</h3>
        <div className="grid gap-1">
          {files.map(item => <button key={item.tableId} aria-pressed={item === file} onClick={() => select(item.tableId)}
            className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-blue-50 aria-pressed:bg-blue-100 aria-pressed:font-semibold aria-pressed:text-blue-900">
            <span className="break-all">{item.tableName}</span>
            {item.warnings.length > 0 && <span className="rounded bg-amber-100 px-2 text-amber-900" title="Warnings">{item.warnings.length}</span>}
          </button>)}
        </div>
      </div>
      <CodePreview key={file.filename + ':' + model.revision} file={file} mode={mode}/>
    </div> : <p className="rounded-lg bg-slate-50 p-8 text-center text-slate-600">Add a table to generate TypeScript.</p>}
  </section>
}
