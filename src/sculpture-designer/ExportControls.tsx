import { orientations, papers, scopes } from './exportSettings'
import type { ExportSettings } from './types'

type Props = { settings:ExportSettings, change:(o:ExportSettings) => void, panelIds:string[], current:string, select:(id:string) => void }
export default function ExportControls({settings,change,panelIds,current,select}:Props) {
  const field = 'mt-1 block w-full rounded-md border border-slate-300 bg-white p-2'
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-semibold">Export &amp; Print</h2>
    <label className="block">{settings.scope.toLowerCase().includes('rib') ? 'Source rib' : settings.scope.toLowerCase().includes('gusset') ? 'Source gusset' : 'Source panel'}
      <select value={current} className={field} onChange={e => select(e.target.value)}>
        {panelIds.map(id => <option key={id}>{id}</option>)}
      </select>
    </label>
    {([['scope','Export scope',scopes],['paper','Paper size',Object.keys(papers)],['orientation','Orientation',orientations]] as const)
      .map(([key,label,options]) => <label key={key} className="block">{label}
        <select className={field} value={settings[key]} onChange={e => change({...settings,[key]:e.target.value})}>
          {options.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>)}
    <label className="block">Margin (mm)
      <input className={field} type="number" min="0" max="70" step="any" value={Number.isFinite(settings.margin) ? settings.margin : ''}
        onChange={e => change({...settings,margin:e.target.valueAsNumber})}/>
    </label>
    {([['panelIds','Panel IDs'],['edgeIds','Edge IDs'],['foldLines','Fold lines'],['dimensions','Dimensions'],['calibration','25 mm calibration square']] as const)
      .map(([key,label]) => <label key={key} className="block">
        <input type="checkbox" checked={settings[key]} onChange={e => change({...settings,[key]:e.target.checked})}/> {label}
      </label>)}
  </aside>
}
