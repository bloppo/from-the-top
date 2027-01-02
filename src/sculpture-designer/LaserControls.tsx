import type { LaserCutSettings } from './types'

const controls = {
  exterior:'Exterior cuts',interior:'Interior cuts',folds:'Fold lines',
  panelIds:'Engrave part IDs',edgeIds:'Engrave edge IDs',reference:'Sheet reference boundary'
}

export default function LaserControls({settings:s,change,sheets,close}:{
  settings:LaserCutSettings,change:(s:LaserCutSettings)=>void,sheets:boolean,close:()=>void
}) {
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <button className="rounded-md bg-blue-100 px-3 py-1.5 text-blue-900" onClick={close}>← Back to {sheets ? 'layout' : 'export'}</button>
    <h2 className="font-semibold">Laser cutting · DXF</h2>
    <p>Actual size · millimeters</p>
    <label className="block">Measured kerf (mm)
      <input className="mt-1 block w-full rounded border p-1.5" type="number" min={0} step="any"
        value={Number.isFinite(s.kerf) ? s.kerf : ''} onChange={e => change({...s,kerf:e.target.valueAsNumber})}/>
    </label>
    <label className="block"><input type="checkbox" checked={s.compensate}
      onChange={e => change({...s,compensate:e.target.checked})}/> Apply compensation</label>
    {s.compensate && <p className="rounded bg-amber-50 p-2 text-amber-900">Disable additional kerf compensation in the receiving software.</p>}
    <fieldset className="space-y-2 border-t pt-2">
      <legend className="font-medium">Operations</legend>
      {(Object.keys(controls) as (keyof typeof controls)[]).map(k => k==='reference' && !sheets ? null :
        <label className="block" key={k}><input type="checkbox" checked={s[k]}
          onChange={e => change({...s,[k]:e.target.checked})}/> {controls[k]}</label>)}
    </fieldset>
  </aside>
}
