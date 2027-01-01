import type { TabDimensions, TabSettings } from './types'

export function DimensionFields({value,change}:{value:TabDimensions,change:(next:TabDimensions) => void}) {
  const field = 'block w-full rounded border border-slate-300 bg-white p-1.5'
  return <div className="grid grid-cols-2 gap-2 text-xs">
    <label className="col-span-2">Tab shape
      <select className={field} value={value.shape} onChange={e => change({...value,shape:e.target.value as TabDimensions['shape']})}>
        <option>Trapezoidal</option><option>Rectangular</option>
      </select>
    </label>
    {(['depth','clearance','taper'] as const).map(key => key === 'taper' && value.shape === 'Rectangular' ? null :
      <label key={key}>{({depth:'Depth (mm)',clearance:'Clearance (mm)',taper:'Taper (°)'})[key]}
        <input className={field} type="number" min="0" step="any" value={Number.isFinite(value[key]) ? value[key] : ''}
          onChange={e => change({...value,[key]:e.target.valueAsNumber})}/>
      </label>)}
  </div>
}

export default function TabControls({settings,change}:{settings:TabSettings,change:(s:TabSettings) => void}) {
  return <fieldset className="space-y-2 border-b border-slate-200 pb-3 text-xs">
    <legend className="mb-2 text-sm font-semibold">Joining tabs</legend>
    <label className="block"><input type="checkbox" checked={settings.enabled}
      onChange={e => change({...settings,enabled:e.target.checked})}/> Generate tabs</label>
    {settings.enabled && <>
      <DimensionFields value={settings} change={next => change({...settings,...next})}/>
      <label className="block"><input type="checkbox" checked={settings.foldLines}
        onChange={e => change({...settings,foldLines:e.target.checked})}/> Tab fold lines</label>
      <label className="block"><input type="checkbox" checked={settings.dimensions}
        onChange={e => change({...settings,dimensions:e.target.checked})}/> Tab dimensions</label>
      <p className="text-slate-600">Automatic ownership. Select an edge to edit. Save the design to keep changes.</p>
    </>}
  </fieldset>
}
