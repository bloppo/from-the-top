import type { Severity, ValidationReport } from './types'

const styles = {
  Error: 'bg-red-50 text-red-800',
  Warning: 'bg-amber-50 text-amber-900',
  Suggestion: 'bg-blue-50 text-blue-900',
}

export default function ValidationSummary({ report }: { report: ValidationReport }) {
  const { counts, healthy, total } = report
  const percent = Math.floor(healthy * 100 / total)
  return <div>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-xl bg-slate-900 p-4 text-white">
        <dt className="text-sm font-medium">Model health</dt>
        <dd className="mt-1 text-3xl font-semibold">{percent}%</dd>
      </div>
      {(Object.keys(styles) as Severity[]).map(level => <div key={level} className={'rounded-xl p-4 ' + styles[level]}>
        <dt className="text-sm font-medium">{level}s</dt>
        <dd className="mt-1 text-3xl font-semibold">{counts[level]}</dd>
      </div>)}
    </dl>
    <p className="mt-2 text-sm text-slate-600">{healthy} of {total} records have no errors or warnings. Suggestions do not affect health.</p>
  </div>
}
