import { useMemo, useState } from 'react'
import { defaultMaterial } from './materialProfiles'
import { defaultGussets } from './gussetSettings'
import { generateGussets } from './gussetGeneration'
import GussetControls from './GussetControls'
import GussetLibrary from './GussetLibrary'
import GussetProperties from './GussetProperties'
import GussetViewport from './GussetViewport'
import type { Sculpture, TabSession } from './types'

type Props = {model:Sculpture,tabs:TabSession,setTabs:(t:TabSession) => void,selected:string,
  select:(id:string) => void,exportOne:(id:string) => void}

export default function GussetWorkspace({model,tabs,setTabs,selected,select,exportOne}:Props) {
  const settings = tabs.gussets ?? defaultGussets
  const [view,setView] = useState({transparent:true,isolated:false,exploded:false,visible:true})
  const data = useMemo(() => generateGussets(model,tabs),[model,tabs])
  const item = data.items.find(g => g.id === selected || g.edge.id === selected) ?? data.items[0]
  function update(id:string,station?:number|null) {
    const overrides = {...settings.overrides}
    if (station === undefined) delete overrides[id]
    else overrides[id] = station
    setTabs({...tabs,gussets:{...settings,overrides}})
    select(station === null ? '' : id)
  }
  const invalid = data.items.filter(g => g.error).length
  const warnings = data.items.filter(g => g.warning).length
  const area = data.patterns.reduce((sum,p) => sum+p.items.length*p.items[0].geometry.area,0)
  return <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
    <aside className="space-y-4 overflow-auto rounded-xl bg-white p-4">
      <GussetControls {...{settings,view,setView}} skin={(tabs.material ?? defaultMaterial).thickness}
        change={gussets => setTabs({...tabs,gussets})}/>
      {settings.enabled && <GussetLibrary data={data} selected={item?.id ?? ''} pick={select} restore={id => update(id)}/>}
    </aside>
    <GussetViewport {...{model,view,select}} items={data.items} item={item} labels={settings.labels}/>
    <aside className="space-y-3 overflow-auto rounded-xl bg-white p-4">
      {!settings.enabled ? <p>Enable Generate gussets to place internal angle guides on convex joints.</p> :
        <section className="space-y-1 rounded-lg bg-blue-50 p-3">
          <h2 className="font-semibold">{data.items.length} gussets · {data.patterns.length} {data.patterns.length === 1 ? 'pattern' : 'patterns'}</h2>
          <p>Valid area {area.toFixed(2)} mm²</p>
          <p>{invalid} invalid · {warnings} warnings</p>
          <p className="text-xs">Green · valid. Yellow · selected. Red · invalid. Orange · possible interference.</p>
          {data.items.length > 60 && settings.labels && <p className="text-xs">Dense view · only the selected ID is shown. Isolate a joint to see its IDs.</p>}
          {!!data.concave.length && <p>Skipped {data.concave.length} concave or unsupported joints ({data.concave.slice(0,4).join(', ')}).</p>}
          {data.error && <p role="alert" className="text-red-800">{data.error}</p>}
          {model.report?.boundaryEdges ? <p>Open mesh · check face orientation.</p> : null}
        </section>}
      {item && <GussetProperties key={item.id} item={item} update={n => update(item.id,n)} exportOne={() => exportOne(item.id)}/>}
    </aside>
  </div>
}
