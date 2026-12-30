import type { Comparison } from './schemaDiff'

const colors = {
  Added: 'bg-emerald-50 text-emerald-900',
  Removed: 'bg-red-50 text-red-900',
  Modified: 'bg-amber-50 text-amber-950',
  Relationship: 'bg-blue-50 text-blue-900',
}

type Props = { diff: Comparison, selected: Set<number>, toggle: (index: number) => void }

export default function SchemaDiffPanel({ diff, selected, toggle }: Props) {
  return <div className="grid gap-2 break-words text-sm">
    {diff.errors.map((error, i) => <p key={i} className="text-red-800" role="alert">{error}</p>)}
    {!!diff.warnings.length && <details className="rounded-md border border-amber-300 p-2">
      <summary className="cursor-pointer font-medium">Warnings ({diff.warnings.length})</summary>
      <ul className="list-inside list-disc">{diff.warnings.map((w,i) => <li key={i}>{w}</li>)}</ul>
    </details>}
    {!diff.changes.length && !diff.errors.length && <p role="status">No differences in the modeled schema.</p>}
    {diff.changes.map(({ kind, detail, table, operation, risk }, i) =>
      <div key={i} className={'rounded-md px-3 py-2 ' + colors[kind]}>
        <strong>{kind} · {table}</strong>
        <p className="whitespace-pre-wrap">{detail}</p>
        {!operation ? <p className="font-semibold">Manual review · No SQL generated{risk && ' · ' + risk}</p>
          : risk ? <label className="mt-1 flex items-center gap-2 font-medium">
            <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)}/>
            Include · {risk}
          </label> : null}
      </div>)}
  </div>
}
