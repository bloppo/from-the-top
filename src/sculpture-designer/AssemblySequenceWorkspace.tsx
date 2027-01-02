import { useMemo, useState } from 'react'
import { assemblyPlan } from './assemblyPlan'
import { useAssemblyPlayback } from './useAssemblyPlayback'
import AssemblyAnimation from './AssemblyAnimation'
import AssemblyTimeline from './AssemblyTimeline'
import AssemblyStepProperties from './AssemblyStepProperties'
import AssemblyPlaybackControls from './AssemblyPlaybackControls'
import type { AssemblyGraph, AssemblyPlan, GussetSet, RibSet, Sculpture, TabSession } from './types'

type Props = {model:Sculpture,graph:AssemblyGraph,start?:string,tabs?:TabSession,frame?:RibSet,supports?:GussetSet}

export default function AssemblySequenceWorkspace({model,graph,start,tabs,frame,supports}:Props) {
  const [first,setFirst] = useState(start ?? model.panels[0]?.id)
  const plan = useMemo(() => assemblyPlan(graph,first,tabs,frame,supports),[graph,first,tabs,frame,supports])
  if (!plan.steps.length) return <p role="alert">No components available for assembly.</p>
  return <Sequence key={first} {...{model,plan,first,setFirst}}/>
}

function Sequence({model,plan,first,setFirst}:{
  model:Sculpture,plan:AssemblyPlan,first:string,setFirst:(id:string)=>void
}) {
  const [remaining,setRemaining] = useState(true)
  const [explode,setExplode] = useState(false)
  const player = useAssemblyPlayback(plan.steps.length)
  const {index,progress,jump} = player
  const choices = useMemo(() => model.panels.map(p => <option key={p.id}>{p.id}</option>),[model])
  return <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[16rem_minmax(0,1fr)_17rem]">
    <aside className="flex max-h-96 min-h-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 xl:max-h-none">
      <label>Starting panel
        <select className="ml-2 rounded border p-1" value={first} onChange={e => setFirst(e.target.value)}>{choices}</select>
      </label>
      <label><input type="checkbox" checked={explode} onChange={e => setExplode(e.target.checked)}/> Exploded view</label>
      <label><input type="checkbox" checked={remaining} onChange={e => setRemaining(e.target.checked)}/> Show remaining parts</label>
      <AssemblyTimeline steps={plan.steps} {...{index,jump}}/>
    </aside>
    <div className="flex min-h-0 min-w-0 flex-col gap-2 overflow-auto [&>section]:flex-1 xl:[&>section]:min-h-52">
      <AssemblyAnimation steps={plan.steps} {...{model,index,progress,explode,remaining}}/>
      <AssemblyPlaybackControls player={player} count={plan.steps.length}/>
    </div>
    <AssemblyStepProperties {...{plan,index}}/>
  </div>
}
