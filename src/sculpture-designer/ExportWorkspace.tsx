import LaserWorkspace, { type LaserPreferences } from './LaserWorkspace'
import { useMemo, useState } from 'react'
import { prepareInventory, inventoryCuts } from './fabricationInventory'
import { generateGussets } from './gussetGeneration'
import { generateRibs } from './ribGeneration'
import { printLayout } from './printLayout'
import { settingsError } from './exportSettings'
import ExportControls from './ExportControls'
import ExportProperties from './ExportProperties'
import PrintPreview from './PrintPreview'
import type { ExportSettings, Sculpture, TabSession } from './types'

type Props = LaserPreferences & {rib?:string,setRib?:(id:string) => void,gusset?:string,setGusset?:(id:string) => void,model:Sculpture, selected:string, select:(id:string) => void, tabs:TabSession,
  settings:ExportSettings, change:(o:ExportSettings) => void}

export default function ExportWorkspace({model,selected,select,tabs,settings,change,gusset,setGusset,rib,setRib,laser,setLaser}:Props) {
  const [preparing,prepare] = useState(false)
  const data = useMemo(() => {
    try {
      return prepareInventory(model,tabs)
    } catch (e) { return e instanceof Error ? e.message : 'Missing geometry.' }
  },[model,tabs])
  const ids = useMemo(() => model.panels.map(p => p.id),[model])
  const current = ids.includes(selected) ? selected :
    model.edges.find(e => e.id === selected)?.panels[0]?.id ?? ids[0]
  const complete = settings.scope === 'Complete fabrication set'
  const onlyGussets = settings.scope.toLowerCase().includes('gusset')
  const include = onlyGussets || (complete && !!tabs.gussets?.enabled)
  const supports = useMemo(() => include ? generateGussets(model,tabs) : undefined,[include,model,tabs])
  const chosen = supports?.items.find(g => g.id === gusset) ?? supports?.items.find(g => g.edge.id === selected) ?? supports?.items[0]
  const onlyRibs = settings.scope.toLowerCase().includes('rib')
  const includeRibs = onlyRibs || (complete && !!tabs.ribs?.enabled)
  const frame = useMemo(() => includeRibs ? generateRibs(model,tabs,supports) : undefined,[includeRibs,model,tabs,supports])
  const chosenRib = frame?.items.find(r => r.id === rib) ?? frame?.items[0]
  const result = useMemo(() => {
    const error = settingsError({tabs,output:settings})
    if (error) return error
    if (typeof data === 'string') return data
    try {
      const cuts = inventoryCuts(data,settings,current,supports,chosen,frame,chosenRib)
      return {cuts,layout:printLayout(cuts,settings)}
    } catch (e) { return e instanceof Error ? e.message : 'Cannot prepare patterns.' }
  },[current,data,tabs,settings,supports,chosen,frame,chosenRib])
  if (preparing && typeof result!=='string') return <LaserWorkspace source={{patterns:result.cuts}}
    {...{laser,setLaser}} close={() => prepare(false)}/>
  return <div className="grid min-h-0 gap-3 text-sm xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <ExportControls settings={settings} change={change} current={onlyRibs ? chosenRib?.id ?? '' : onlyGussets ? chosen?.id ?? '' : current}
      select={onlyRibs && setRib ? setRib : onlyGussets && setGusset ? setGusset : select}
      panelIds={onlyRibs ? frame?.items.map(r => r.id) ?? [] : onlyGussets ? supports?.items.map(g => g.id) ?? [] : ids}/>
    {typeof result === 'string' ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{result}</p> :
      <>
        <PrintPreview key={(onlyRibs ? chosenRib?.id ?? '' : current)+settings.scope+settings.paper+settings.orientation} layout={result.layout} settings={settings}/>
        <ExportProperties openLaser={() => prepare(true)} skipped={supports?.concave.length} material={tabs.settings.enabled ? tabs.material : undefined} patterns={result.cuts} layout={result.layout} settings={settings}/>
      </>}
  </div>
}
