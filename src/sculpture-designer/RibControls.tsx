import { orientations } from './ribPlacement'
import type { RibSettings } from './types'

export type RibView = {transparent:boolean,isolated:boolean,exploded:boolean,shell:boolean}
type Props = {settings:RibSettings,change:(s:RibSettings) => void,skin:number,view:RibView,setView:(v:RibView) => void}
export default function RibControls({settings:s,change,skin,view,setView}:Props) {
  const field = 'mt-1 block w-full rounded border border-slate-300 bg-white p-1.5'
  const numeric = (key:'horizontal'|'vertical'|'transverse'|'ringWidth'|'thickness'|'clearance'|'slotClearance',title:string,count=false) =>
    <label key={key}>{title}
      <input type="number" className={field} min={0} max={count ? 24 : undefined} step={count ? 1 : 'any'}
        value={Number.isFinite(s[key]) ? s[key] : ''} onChange={e => change({...s,[key]:e.target.valueAsNumber})}/>
    </label>
  return <fieldset className="space-y-2 text-xs">
    <legend className="mb-2 text-base font-semibold">Internal ribs</legend>
    <label className="block"><input type="checkbox" checked={s.enabled} onChange={e => change({...s,enabled:e.target.checked})}/> Generate ribs</label>
    {s.enabled && <>
      <label className="block">Rib style
        <select className={field} value={s.style} onChange={e => change({...s,style:e.target.value as RibSettings['style']})}>
          <option>Solid</option><option>Ring</option><option>Interlocking</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">{orientations.map(o => numeric(o.key,o.name,true))}
        {s.style === 'Ring' && numeric('ringWidth','Ring width (mm)')}
      </div>
      <label className="block"><input type="checkbox" checked={s.inherit}
        onChange={e => change({...s,inherit:e.target.checked})}/> Use panel stock ({skin} mm)</label>
      {!s.inherit && numeric('thickness','Rib stock (mm)')}
      <div className="grid grid-cols-2 gap-2">
        {numeric('clearance','Panel gap (mm)')}{numeric('slotClearance','Slot gap (mm)')}
      </div>
      <label className="block"><input type="checkbox" disabled={s.style === 'Interlocking'}
        checked={s.automaticSlots || s.style === 'Interlocking'} onChange={e => change({...s,automaticSlots:e.target.checked})}/> Automatic slots</label>
      <label className="block"><input type="checkbox" checked={s.labels} onChange={e => change({...s,labels:e.target.checked})}/> Show rib IDs</label>
      {(['shell','transparent','isolated','exploded'] as const).map(k => <label className="block" key={k}>
        <input type="checkbox" checked={view[k]} onChange={e => setView({...view,[k]:e.target.checked})}/>
        {' '+({shell:'Show shell',transparent:'Transparent panels',isolated:'Isolate rib',exploded:'Exploded view'})[k]}
      </label>)}
    </>}
  </fieldset>
}
