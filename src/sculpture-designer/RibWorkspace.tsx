import { useMemo, useState } from 'react'
import { defaultMaterial } from './materialProfiles'
import { defaultRibs } from './ribSettings'
import { generateRibs } from './ribGeneration'
import RibControls from './RibControls'
import RibLibrary from './RibLibrary'
import RibViewport from './RibViewport'
import RibProperties from './RibProperties'
import type { Sculpture, TabSession } from './types'

type Props = {model:Sculpture,tabs:TabSession,setTabs:(s:TabSession) => void,selected:string,
  select:(id:string) => void,exportOne:(id:string) => void}
export default function RibWorkspace({model,tabs,setTabs,selected,select,exportOne}:Props) {
  const settings = tabs.ribs ?? defaultRibs
  const [view,setView] = useState({transparent:true,isolated:false,exploded:false,shell:true})
  const data = useMemo(() => generateRibs(model,tabs),[model,tabs])
  const rib = data.items.find(r => r.id === selected) ?? data.items[0]
  function update(id:string,n?:number|null) {
    const overrides = {...settings.overrides}
    if (n === undefined) delete overrides[id]
    else overrides[id] = n
    setTabs({...tabs,ribs:{...settings,overrides}})
    select(n === null ? '' : id)
  }
  return <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
    <aside className="space-y-4 overflow-auto rounded-xl bg-white p-4">
      <RibControls {...{settings,view,setView}} skin={(tabs.material ?? defaultMaterial).thickness}
        change={ribs => setTabs({...tabs,ribs})}/>
      {settings.enabled && <RibLibrary data={data} selected={rib?.id} pick={select} restore={id => update(id)}/>}
    </aside>
    <RibViewport {...{model,view,select}} labels={settings.labels} items={data.items} selected={rib?.id}/>
    <aside className="space-y-3 overflow-auto rounded-xl bg-white p-4">
      {settings.enabled ? <section className="space-y-1 rounded-lg bg-blue-50 p-3">
        <h2 className="font-semibold">{data.items.length} ribs · {data.patterns.length} patterns</h2>
        <p>Valid area {data.patterns.reduce((n,p) => n+p.items.length*p.items[0].area,0).toFixed(2)} mm²</p>
        <p>{data.items.filter(r => r.issues.length).length} invalid · {data.items.filter(r => r.warnings.length).length} warnings</p>
        <small>Yellow · selected. Red · invalid. Orange · interference.</small>
        {data.error && <p role="alert" className="text-red-800">{data.error}</p>}
      </section> : <p>Enable Generate ribs to section the model. Horizontal ribs follow XZ, vertical ribs XY and transverse ribs YZ.</p>}
      {rib && <RibProperties key={rib.id} rib={rib} blocked={!!data.error} update={n => update(rib.id,n)} exportOne={() => exportOne(rib.id)}/>}
    </aside>
  </div>
}
