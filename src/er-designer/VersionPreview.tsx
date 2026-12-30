import type { Model } from './types'
import { compareSchemas } from './schemaDiff'

const colors = {
  Added: 'bg-emerald-50 text-emerald-900',
  Removed: 'bg-red-50 text-red-900',
  Modified: 'bg-amber-50 text-amber-950',
  Relationship: 'bg-blue-50 text-blue-900',
}

function definitions(model: Model) {
  const columns = model.tables.flatMap(t => t.columns.map(c => ({ ...c, name: t.name + '.' + c.name })))
  const names = new Map(columns.map(c => [c.id, c.name]))
  const links = model.relationships.map(l => ({ ...l, name: names.get(l.source) + ' → ' + names.get(l.target) }))
  return new Map([model, ...model.tables, ...columns, ...links].map(item => [
    item.id, { name: item.name, description: item.description, business: 'businessDefinition' in item ? item.businessDefinition : undefined },
  ] as const))
}

export default function VersionPreview({ from, to }: { from: Model, to: Model }) {
  const old = definitions(from)
  const next = definitions(to)
  const edits = Array.from(new Set([...old.keys(), ...next.keys()])).flatMap(id => {
    const before = old.get(id)
    const after = next.get(id)
    return (['description','business'] as const).flatMap(key => {
      const a = before?.[key] || ''
      const b = after?.[key] || ''
      if (a === b) return []
      return [{ label: (after?.name ?? before?.name) + (key === 'business' ? ' · Business definition' : ' · Description'), a, b }]
    })
  })
  const diff = compareSchemas({ model: from, errors: [], warnings: [] }, to)
  const moved = to.tables.filter(t => from.tables.some(old => old.id === t.id && (old.x !== t.x || old.y !== t.y)))
  return <section className="grid gap-2 break-words text-sm">
    <h3 className="font-semibold">{from.name} v{from.revision} → {to.name} v{to.revision}</h3>
    {from.name !== to.name && <p>Model renamed to {to.name}</p>}
    {moved.length > 0 && <p>Repositioned tables · {moved.map(t => t.name).join(', ')}</p>}
    {edits.map(({ label, a, b }, i) => <div key={i} className="rounded-md bg-blue-50 p-2 text-blue-950">
      <strong>{label}</strong>
      <p className="whitespace-pre-wrap">{a || 'Empty'} → {b || 'Empty'}</p>
    </div>)}
    {!diff.changes.length && <p>No schema changes.</p>}
    {diff.changes.map((change, i) => <div key={i} className={'rounded-md p-2 ' + colors[change.kind]}>
      <strong>{change.kind} · {change.table}</strong> {change.detail}
    </div>)}
    <details className="rounded-md border p-3">
      <summary className="cursor-pointer">Version {to.revision} · {to.tables.length} tables · {to.relationships.length} relationships</summary>
      {to.tables.map(t => <div className="mt-2" key={t.id}>
        <strong>{t.name}</strong>
        {t.columns.map(c => <p className="font-mono text-xs" key={c.id}>
          {c.name} {c.dataType} {c.primary && 'PK'} {c.unique && 'UNIQUE'} {!c.nullable && 'NOT NULL'} {c.defaultValue && 'DEFAULT ' + c.defaultValue}
        </p>)}
      </div>)}
    </details>
  </section>
}
