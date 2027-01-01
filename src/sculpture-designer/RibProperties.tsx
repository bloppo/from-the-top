import { useState } from 'react'
import RibPreview from './RibPreview'
import type { Rib } from './types'

type Props = {rib:Rib,update:(n?:number|null) => void,exportOne:() => void,blocked:boolean}
export default function RibProperties({rib:r,update,exportOne,blocked}:Props) {
  const [draft,edit] = useState('')
  const button = 'rounded bg-blue-100 px-2 py-1 text-blue-900 disabled:opacity-50'
  return <section className="space-y-3">
    <h2 className="text-lg font-semibold">{r.id} · {'XYZ'[r.axis]} = {r.station.toFixed(2)} mm</h2>
    <RibPreview rib={r}/>
    <div>Stock {r.thickness} mm · {r.area.toFixed(2)} mm²<br/>Cut length {r.perimeter.toFixed(2)} mm</div>
    <form onSubmit={e => {e.preventDefault();update(Number(draft));edit('')}} className="space-y-2">
      <label className="block">Position from model origin (mm)
        <input type="number" required step="any" min={-1e9} max={1e9} placeholder={r.station.toFixed(2)}
          value={draft} onChange={e => edit(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-1.5"/>
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={!draft}>Move</button>
        <button type="button" className={button} onClick={() => {update();edit('')}}>Automatic</button>
        <button type="button" className={button} onClick={() => update(null)}>Remove</button>
      </div>
    </form>
    {!!r.slots.length && <div><h3 className="font-semibold">Slots · width × depth</h3>
      {r.slots.map((s,i) => <p key={i}>{s.mate} · {s.width.toFixed(2)} × {s.depth.toFixed(2)} mm</p>)}</div>}
    {r.issues.map((issue,i) => <p className="text-red-800" key={i}>{issue}</p>)}
    {r.warnings.map((warning,i) => <p className="text-orange-800" key={i}>{warning}</p>)}
    <button className={button} disabled={blocked || !!r.issues.length || !!r.warnings.length} onClick={exportOne}>Export rib</button>
  </section>
}
