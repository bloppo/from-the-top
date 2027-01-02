import { preset as applyProfile, profiles } from './materialProfiles'
import { sizes, sheetError } from './sheetSettings'
import type { NestingSettings, MaterialProfile } from './types'

export default function SheetControls({sheet,setSheet,material,changeMaterial,generate,cancel,progress}:{
  sheet:NestingSettings,setSheet:(s:NestingSettings)=>void,material:MaterialProfile,changeMaterial:(m:MaterialProfile)=>void,
  generate:()=>void,cancel:()=>void,progress?:number
}) {
  const error = sheetError(sheet)
  const field = 'block w-full rounded border border-slate-300 bg-white p-1.5'
  const preset = Object.entries(sizes).find(([,v]) => v[0]===sheet.width && v[1]===sheet.height)
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-semibold">Sheet stock</h2>
    <label className="block">Material profile<select className={field} value={material.name}
      onChange={e => changeMaterial(applyProfile(e.target.value as keyof typeof profiles,material))}>
      {Object.keys(profiles).map(k => <option key={k}>{k}</option>)}
    </select></label>
    <p>{material.name} · {material.thickness} mm panels. Different thicknesses use separate sheets.</p>
    <label className="block">Components<select className={field} value={sheet.stock} onChange={e => setSheet({...sheet,stock:e.target.value})}>
      {['All parts','Panels','Gussets','Ribs'].map(v => <option key={v}>{v}</option>)}
    </select></label>
    <label className="block">Stock size<select className={field} value={preset?.[0] ?? 'Custom'} onChange={e => {
      const [width,height] = sizes[e.target.value as keyof typeof sizes]
      setSheet({...sheet,width,height})
    }}>
      <option disabled>Custom</option>{Object.keys(sizes).map(k => <option key={k}>{k}</option>)}
    </select></label>
    <div className="grid grid-cols-2 gap-2">
      {(['width','height','margin','gap'] as const).map(k => <label className="capitalize" key={k}>{k} (mm)
        <input className={field} type="number" min={0} max={10000} step="any" value={Number.isFinite(sheet[k]) ? sheet[k] : ''}
          onChange={e => setSheet({...sheet,[k]:e.target.valueAsNumber})}/>
      </label>)}
    </div>
    <label className="block"><input type="checkbox" checked={sheet.grainLocked}
      onChange={e => setSheet({...sheet,grainLocked:e.target.checked})}/> Lock grain (0° or 180°)</label>
    {!sheet.grainLocked && <p>Rotate in 90° steps</p>}
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {progress===undefined ? <button disabled={!!error} className="w-full rounded-md bg-blue-800 p-2 text-white disabled:opacity-40" onClick={generate}>Generate layout</button> :
      <><progress className="w-full" max={100} value={progress}/><button onClick={cancel}>Cancel · {progress}%</button></>}
  </aside>
}
