import type { ImportResult } from './types'

export default function ImportPreview({ result }: { result: ImportResult }) {
  const { model, errors, warnings } = result
  const columns = model.tables.flatMap(t => t.columns.map(c => [c.id, t.name + '.' + c.name] as const))
  const labels = new Map(columns)
  return <section className="space-y-3 text-sm">
    <h3 className="rounded-md bg-blue-100 p-3 font-semibold text-blue-950">
      Tables {model.tables.length} · Columns {columns.length} · Relationships {model.relationships.length}
    </h3>
    {errors.length > 0 && <ul role="alert" className="list-inside list-disc text-red-800">
      {errors.map((error, i) => <li key={i}>{error}</li>)}
    </ul>}
    {warnings.length > 0 && <details open className="rounded-md bg-amber-50 p-3 text-amber-950">
      <summary className="cursor-pointer font-medium">Warnings ({warnings.length})</summary>
      <ul className="list-inside list-disc">{warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>
    </details>}
    {model.tables.map(t => <details key={t.id} className="rounded-md border p-2">
      <summary className="cursor-pointer font-semibold">{t.name} ({t.columns.length})</summary>
      {t.columns.map(c => <div key={c.id} className="flex justify-between gap-2 border-t p-1">
        <span>{c.name} {c.primary && 'PK'} {c.unique && 'UQ'}</span>
        <code>{c.dataType}{!c.nullable && ' NOT NULL'}{c.defaultValue && ' DEFAULT ' + c.defaultValue}</code>
      </div>)}
    </details>)}
    {model.relationships.map(link => <p key={link.id}>{labels.get(link.source)} → {labels.get(link.target)} ({link.cardinality})</p>)}
  </section>
}
