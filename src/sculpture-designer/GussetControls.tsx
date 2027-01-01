import type { GussetSettings } from './types'

export type ViewOptions = {transparent:boolean,isolated:boolean,exploded:boolean,visible:boolean}
type Props = {settings:GussetSettings, change:(s:GussetSettings) => void, skin:number, view:ViewOptions, setView:(v:ViewOptions) => void}

export default function GussetControls({settings:s,change,skin,view,setView}:Props) {
  const field = 'mt-1 block w-full rounded-md border border-slate-300 bg-white p-1.5'
  return <fieldset className="space-y-2 text-xs">
    <legend className="mb-2 text-base font-semibold">Gussets</legend>
    <label className="block"><input type="checkbox" checked={s.enabled}
      onChange={e => change({...s,enabled:e.target.checked})}/> Generate gussets</label>
    {s.enabled && <>
      <label className="block">Shape
        <select className={field} value={s.shape} onChange={e => change({...s,shape:e.target.value as GussetSettings['shape']})}>
          <option>Triangular</option><option>Truncated</option>
        </select>
      </label>
      <p>Positions are evenly spaced. Edit one station in the inspector.</p>
      <label className="block"><input type="checkbox" checked={s.inherit}
        onChange={e => change({...s,inherit:e.target.checked})}/> Use panel stock ({skin} mm)</label>
      <div className="grid grid-cols-2 gap-2">
        {(['contact','count','clearance','relief','thickness'] as const).map(k =>
          (k === 'relief' && s.shape === 'Triangular') || (k === 'thickness' && s.inherit) ? null :
          <label key={k}>{({contact:'Contact (mm)',count:'Per edge',clearance:'End gap (mm)',relief:'Relief (mm)',thickness:'Stock (mm)'})[k]}
            <input type="number" className={field} min={k === 'count' ? 1 : 0} max={k === 'count' ? 8 : undefined}
              step={k === 'count' ? 1 : 'any'} value={Number.isFinite(s[k]) ? s[k] : ''}
              onChange={e => change({...s,[k]:e.target.valueAsNumber})}/>
          </label>)}
      </div>
      <label className="block"><input type="checkbox" checked={s.labels} onChange={e => change({...s,labels:e.target.checked})}/> Show gusset IDs</label>
      {(['visible','transparent','isolated','exploded'] as const).map(k => <label className="block" key={k}>
        <input type="checkbox" checked={view[k]} onChange={e => setView({...view,[k]:e.target.checked})}/>
        {' '+({visible:'Show gussets',transparent:'Transparent panels',isolated:'Isolate joint',exploded:'Exploded view'})[k]}
      </label>)}
    </>}
  </fieldset>
}
