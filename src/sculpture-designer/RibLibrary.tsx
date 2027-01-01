import type { RibSet } from './types'

type Props = {data:RibSet,selected?:string,pick:(id:string) => void,restore:(id:string) => void}
export default function RibLibrary({data,selected,pick,restore}:Props) {
  return <section className="space-y-1 border-t border-slate-200 pt-3 text-xs">
    <h2 className="mb-2 text-sm font-semibold">Rib inventory</h2>
    {data.items.map(r => <button className="block w-full rounded p-1.5 text-left hover:bg-blue-50 aria-pressed:bg-blue-100"
      key={r.id} aria-pressed={r.id === selected} onClick={() => pick(r.id)}>
      <span className={r.issues.length ? 'text-red-700' : r.warnings.length ? 'text-orange-700' : 'text-green-700'}>●</span>
      {' '+r.id+' · '+'XYZ'[r.axis]+' '+r.station.toFixed(2)+' mm'}
    </button>)}
    {data.removed.map(id => <button className="block p-1 text-blue-800" key={id} onClick={() => restore(id)}>Restore {id}</button>)}
    {!!data.patterns.length && <h3 className="pt-2 font-semibold">Cutting patterns</h3>}
    {data.patterns.map(p => <button key={p.code} onClick={() => pick(p.items[0].id)} className="block text-blue-800">
      {p.code} × {p.items.length} · {p.items[0].area.toFixed(1)} mm²
    </button>)}
  </section>
}
