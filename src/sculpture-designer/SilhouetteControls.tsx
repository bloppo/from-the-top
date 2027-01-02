import type { SilhouetteSettings } from './types'

const fields = [
  ['width','Model width (mm)',.01,1000000,'any'],
  ['depth','Extrusion depth (mm)',.01,1000000,'any'],
  ['threshold','Threshold',0,255,1],
  ['smoothing','Smoothing passes',0,5,1],
  ['tolerance','Simplification (mm)',0,1000000,'any']
] as const
const toggles = [
  ['invert','Invert selection'],['preserveOpenings','Preserve openings'],
  ['removeSpecks','Remove small regions'],['allRegions','Keep all regions']
] as const

export default function SilhouetteControls({settings:s,change}:{
  settings:SilhouetteSettings,change:(next:SilhouetteSettings)=>void
}) {
  return <div className="space-y-2">
    <label className="block">Foreground source
      <select className="mt-1 block w-full rounded border bg-white p-1" value={s.channel}
        onChange={e => change({...s,channel:e.target.value as SilhouetteSettings['channel']})}>
        <option value="Auto">Automatic</option><option value="Brightness">Dark pixels</option><option value="Alpha">Opacity</option>
      </select>
    </label>
    {fields.map(([k,label,min,max,step]) => <label key={k} className="flex items-center justify-between gap-1">
      {label}<input type="number" {...{min,max,step}} className="w-20 rounded border border-slate-300 bg-white p-1"
        value={Number.isFinite(s[k]) ? s[k] : ''} onChange={e => change({...s,[k]:e.target.valueAsNumber})}/>
    </label>)}
    {toggles.map(([k,label]) => <label key={k} className="block">
      <input type="checkbox" checked={s[k]} onChange={e => change({...s,[k]:e.target.checked})}/> {label}
    </label>)}
  </div>
}
