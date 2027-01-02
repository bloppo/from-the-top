import { useMemo, useState } from 'react'
import { buildAssemblyGraph } from './assemblyGraph'
import { validateAssembly } from './assemblyValidation'
import AssemblyControls from './AssemblyControls'
import AssemblyViewport from './AssemblyViewport'
import AssemblySequenceWorkspace from './AssemblySequenceWorkspace'
import AssemblyProperties from './AssemblyProperties'
import { developPanel } from './panelDevelopment'
import { fabricate } from './fabricationPatterns'
import { generateRibs } from './ribGeneration'
import { generateGussets } from './gussetGeneration'
import { tabOwner } from './tabAssignment'
import type { Sculpture, TabSession } from './types'

type Props = { tabs?:TabSession, model:Sculpture, selected:string, select:(id:string) => void, openFlat:() => void }

export default function AssemblyWorkspace({model,selected,select,openFlat,tabs}:Props) {
  const graph = useMemo(() => buildAssemblyGraph(model),[model])
  const report = useMemo(() => validateAssembly(graph),[graph])
  const [surfaces,setSurfaces] = useState(true)
  const [colors,setColors] = useState(true)
  const [sequence,setSequence] = useState(false)
  const panel = model.panels.find(p => p.id === selected)
  const connection = graph.byEdge.get(selected)
  const supports = useMemo(() => tabs?.gussets?.enabled ? generateGussets(model,tabs) : undefined,[model,tabs])
  const frame = useMemo(() => tabs?.ribs?.enabled ? generateRibs(model,tabs,supports) : undefined,[model,tabs,supports])
  const owner = tabs?.settings.enabled && connection?.instruction ? tabOwner(connection,tabs) ?? 'Removed' : undefined
  const source = connection?.edge.panels.find(p => p.id === owner)
  const tab = tabs?.material?.enabled && source ?
    fabricate(developPanel(source),graph,tabs).fabrication?.tabs.find(t => t?.edgeId === selected) : undefined
  return <>
    <div className="flex gap-1 text-sm" role="group" aria-label="Assembly mode">
      {['Inspect','Sequence'].map((name,i) => <button key={name} aria-pressed={sequence===Boolean(i)}
        className="rounded-md bg-blue-100 px-3 py-1.5 text-blue-900 aria-pressed:bg-blue-800 aria-pressed:text-white"
        onClick={() => setSequence(Boolean(i))}>{name}</button>)}
    </div>
    {sequence ? <AssemblySequenceWorkspace {...{model,graph,tabs,frame,supports}} start={panel?.id ?? connection?.edge.panels[0]?.id}/> :
    <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <AssemblyControls {...{graph,selected,select,surfaces,setSurfaces,colors,setColors}}/>
    <AssemblyViewport {...{model,graph,selected,select,surfaces,colors}}/>
    <AssemblyProperties ribs={frame?.items.filter(r => r.panels.some(id => id === panel?.id || connection?.edge.panels.some(p => p.id === id)))}
      gussets={supports?.items.filter(g => g.edge === connection?.edge)} owner={owner} tab={tab} {...{connection,panel,report,select,openFlat}}/>
    </div>}
  </>
}
