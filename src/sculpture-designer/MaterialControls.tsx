import { materialError } from './compensationValidation'
import { preset, profiles } from './materialProfiles'
import type { MaterialProfile } from './types'

type Props = { material:MaterialProfile, change:(m:MaterialProfile) => void, tabsEnabled:boolean }

export default function MaterialControls({material:m,change,tabsEnabled}:Props) {
  const field = 'mt-1 block w-full rounded border border-slate-300 bg-white p-1.5'
  const error = materialError(m)
  return <fieldset className="space-y-2 border-b border-slate-200 pb-3 text-xs">
    <legend className="mb-2 text-sm font-semibold">Material</legend>
    <label className="block"><input type="checkbox" checked={m.enabled}
      onChange={e => change({...m,enabled:e.target.checked})}/> Enable compensation</label>
    {(m.enabled || error) && <>
      {!tabsEnabled && <p>Enable Generate tabs to apply bend adjustments.</p>}
      <label className="block">Material profile
        <select className={field} value={m.name} onChange={e => change(preset(e.target.value as keyof typeof profiles,m))}>
          {Object.keys(profiles).map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        {(['thickness','radius','kFactor','correction'] as const).map(key =>
          <label key={key}>{({thickness:'Thickness (mm)',radius:'Radius (mm)',kFactor:'K-factor',correction:'Correction (mm)'})[key]}
            <input type="number" step="any" className={field} value={Number.isFinite(m[key]) ? m[key] : ''}
              onChange={e => change({...m,[key]:e.target.valueAsNumber})}/>
          </label>)}
      </div>
      <label className="block">Dimension reference
        <select className={field} value={m.reference} onChange={e => change({...m,reference:e.target.value as MaterialProfile['reference']})}>
          <option>Outside</option><option>Inside</option>
        </select>
      </label>
      <label className="block"><input type="checkbox" checked={m.showOriginal}
        onChange={e => change({...m,showOriginal:e.target.checked})}/> Original outline</label>
      <label className="block"><input type="checkbox" checked={m.showCompensated}
        onChange={e => change({...m,showCompensated:e.target.checked})}/> Compensated outline</label>
      <p>Estimates only. Add the measured correction to each bend allowance. Test a sample before cutting.</p>
      {error && <p role="alert" className="text-red-800">{error}</p>}
    </>}
  </fieldset>
}
