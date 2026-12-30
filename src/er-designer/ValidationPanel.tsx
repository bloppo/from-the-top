import type { Issue } from './validation'

export default function ValidationPanel({ issues, focus }: { issues: Issue[], focus: (id: string) => void }) {
  const count = issues.filter(i => i.severity === 'Error').length
  return <div className="max-h-48 overflow-auto border-b bg-slate-50 p-4 text-sm">
    <h2 className="font-semibold" role="status">
      Validation · {count} {count === 1 ? 'error' : 'errors'} · {issues.length - count} {issues.length - count === 1 ? 'warning' : 'warnings'}
    </h2>
    <ul className="mt-1 space-y-1">{issues.map(({ table, message, severity }, index) =>
      <li key={index} className={severity === 'Error' ? 'text-red-800' : 'text-amber-900'}>
        {severity} · {table && <button className="font-semibold underline" onClick={() => focus(table.id)}>{table.name}</button>} {message}
      </li>)}</ul>
  </div>
}
