import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import type { Model } from './types'
import { fullProject } from './backendGenerator'
import GenerationOptions from './GenerationOptions'
import { generateProject } from './codeGenerator'
import { archive, download } from './codeExport'
import GeneratedFileTree from './GeneratedFileTree'
import CodePreview from './CodePreview'

type Props = { project: Model; models: Model[]; review: () => void }

export default function CodeGeneration({ project, models, review }: Props) {
  const [options, setOptions] = useState(fullProject)
  const { report, name, files } = useMemo(() => generateProject(project, models, options), [project, models, options])
  const [path, select] = useState('')
  const [error, setError] = useState('')
  const current = files.find(f => f.path === path) ?? files.find(f => f.path.startsWith('domain/')) ?? files[0]
  const { counts } = report
  function saveZip() {
    try {
      download(name + '.zip', archive(files))
      setError('')
    } catch {
      setError('Unable to create the archive. Try downloading individual files.')
    }
  }
  return <section className="page-card min-w-0 space-y-4" aria-label="Generate TypeScript">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold wrap-anywhere">{project.name} · TypeScript</h2>
        <p className="text-sm text-slate-600">TypeScript domain model with optional React, Express and Neo4j projects</p>
      </div>
      <button className="action-primary gap-2 disabled:opacity-50" disabled={!current} onClick={saveZip}>
        <Download size={16} />Download ZIP
      </button>
    </div>
    <GenerationOptions options={options} change={next => { setOptions(next); select(''); setError('') }} />
    {options.api && current && <p className="text-sm text-slate-600">Generated routes deny access until you configure authorization. Command endpoints return 501 until implemented.</p>}
    <div className={'flex flex-wrap items-center gap-3 rounded-lg p-3 text-sm ' +
      (counts.Error ? 'bg-red-50 text-red-900' : 'bg-blue-50 text-blue-900')}>
      <strong>{counts.Error ? 'Generation blocked' : 'Validation passed'}</strong>
      <span>Errors ({counts.Error}) · Warnings ({counts.Warning}) · Suggestions ({counts.Suggestion})</span>
      <button className="ml-auto font-medium underline" onClick={review}>Review validation</button>
    </div>
    {files.some(file => file.path.startsWith('application/') || /^domain\/(rules|behaviors)\//.test(file.path)) &&
      <p className="text-sm text-slate-600">Handlers, behaviors and business rules contain TODOs and throw until implemented.</p>}
    {error && <p role="alert">{error}</p>}
    {current ? <div className="grid overflow-hidden rounded-xl border border-slate-200 lg:grid-cols-[minmax(230px,27%)_minmax(0,1fr)]">
      <GeneratedFileTree files={files} current={current.path} select={select} />
      <CodePreview key={current.path + JSON.stringify(options)} file={current} />
    </div> : <p className="py-8 text-center text-sm text-slate-600">
      {counts.Error ? 'Resolve validation errors before generating files.' : 'Add a domain class, command, behavior, rule or event to generate TypeScript.'}
    </p>}
  </section>
}
