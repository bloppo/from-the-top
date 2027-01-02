import type { ImageGenerationSettings } from './types'

const fields = [
  ['width','Model width (mm)',.01,1000000,'any'],
  ['depth','Relief depth (mm)',.01,1000000,'any'],
  ['baseThickness','Base thickness (mm)',.01,1000000,'any'],
  ['resolution','Resolution (2–68)',2,68,1],
  ['smoothing','Smoothing passes (0–10)',0,10,1]
] as const

export default function ImageGenerationControls({settings,change}:{
  settings:ImageGenerationSettings,change:(s:ImageGenerationSettings)=>void
}) {
  return <fieldset className="space-y-2">
    <legend className="font-semibold">Relief settings</legend>
    {fields.map(([key,label,min,max,step]) => <label className="block" key={key}>{label}
      <input type="number" className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1"
        {...{min,max,step}} value={Number.isFinite(settings[key]) ? settings[key] : ''}
        onChange={e => change({...settings,[key]:e.target.valueAsNumber})}/>
    </label>)}
    <label className="block"><input type="checkbox" checked={settings.invert}
      onChange={e => change({...settings,invert:e.target.checked})}/> Invert depth</label>
  </fieldset>
}
