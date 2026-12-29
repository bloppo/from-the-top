import { useMemo, useState } from 'react'
import type { Model, Severity } from './types'
import { validateProject } from './validationEngine'
import ValidationSummary from './ValidationSummary'
import ValidationResults from './ValidationResults'
import type { Actions } from './ValidationResults'

type Props = Actions & { project: Model; models: Model[] }
const filters = ['All', 'Error', 'Warning', 'Suggestion'] as const

export default function Validation({ project, models, go, edit }: Props) {
  const [filter, setFilter] = useState<Severity | 'All'>('All')
  const [run, setRun] = useState(0)
  const { report, revision } = useMemo(() => ({
    report: validateProject(project, models), revision: run,
  }), [project, models, run])
  const results = report.findings.filter(f => filter === 'All' || filter === f.severity)
  return <section className="page-card min-w-0 space-y-4" aria-label="Project validation">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold wrap-anywhere">{project.name} validation</h2>
      <button className="action-primary" onClick={() => setRun(n => n + 1)}>Validate</button>
    </div>
    <ValidationSummary report={report} />
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
      {filters.map(level => <button key={level} aria-pressed={filter === level} onClick={() => setFilter(level)}
        className="rounded-full border border-slate-200 px-3 py-1.5 text-sm aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white">
        {level === 'All' ? level : level + 's'}
      </button>)}
      <span role="status" className="ml-auto text-sm text-slate-600" key={revision}>
        {revision > 0 && 'Checked · '}{results.length} of {report.findings.length} findings
      </span>
    </div>
    {results.length ? <ValidationResults findings={results} go={go} edit={edit} /> :
      <p className="py-6 text-center text-sm text-slate-600">
        {report.findings.length ? 'No findings for this filter.' : 'No findings for this project.'}
      </p>}
  </section>
}
