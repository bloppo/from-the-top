import { useState } from 'react'
import { edgeLength } from './geometry'
import GussetPreview from './GussetPreview'
import type { Gusset } from './types'

type Props = {item:Gusset, update:(station?:number|null) => void, exportOne:() => void}
export default function GussetProperties({item,update,exportOne}:Props) {
  const [draft,setDraft] = useState('')
  const {edge,geometry:g} = item
  const button = 'rounded-md bg-blue-100 px-2 py-1 text-blue-900 disabled:opacity-40'
  return <section className="space-y-3">
    <h2 className="text-lg font-semibold">{item.id} · {edge.id}</h2>
    <p>{edge.panels.map(p => p.id).join(' ↔ ')} · {g.angle.toFixed(2)}°</p>
    <GussetPreview item={item}/>
    <p>Stock {item.thickness} mm<br/>Area {g.area.toFixed(2)} mm²<br/>Cut {g.perimeter.toFixed(2)} mm</p>
    <p>Station {item.station.toFixed(2)} mm from {edge.start.id} toward {edge.end.id}</p>
    <form className="space-y-2" onSubmit={e => {e.preventDefault();update(Number(draft));setDraft('')}}>
      <label className="block">Station (mm)
        <input type="number" className="mt-1 w-full rounded border border-slate-300 p-1.5" min="0" max={edgeLength(edge)}
          step="any" required placeholder={item.station.toFixed(2)} value={draft} onChange={e => setDraft(e.target.value)}/>
      </label>
      <div className="flex flex-wrap gap-2">
        <button disabled={!draft} className={button}>Move</button>
        <button type="button" className={button} onClick={() => {update();setDraft('')}}>Automatic</button>
        <button type="button" className={button} onClick={() => update(null)}>Remove</button>
      </div>
    </form>
    {item.error && <p role="alert" className="text-red-800">{item.error}</p>}
    {item.warning && <p className="text-orange-800">{item.warning}</p>}
    <button className={button} disabled={!!item.error || !!item.warning} onClick={exportOne}>Export gusset</button>
  </section>
}
