import { useMemo, useState } from 'react'
import { buildAssemblyGraph } from './assemblyGraph'
import { validateAssembly } from './assemblyValidation'
import AssemblyControls from './AssemblyControls'
import AssemblyViewport from './AssemblyViewport'
import AssemblyProperties from './AssemblyProperties'
import { tabOwner } from './tabAssignment'
import type { Sculpture, TabSession } from './types'

type Props = { tabs?:TabSession, model:Sculpture, selected:string, select:(id:string) => void, openFlat:() => void }

export default function AssemblyWorkspace({model,selected,select,openFlat,tabs}:Props) {
  const graph = useMemo(() => buildAssemblyGraph(model),[model])
  const report = useMemo(() => validateAssembly(graph),[graph])
  const [surfaces,setSurfaces] = useState(true)
  const [colors,setColors] = useState(true)
  const panel = model.panels.find(p => p.id === selected)
  const connection = graph.byEdge.get(selected)
  return <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <AssemblyControls {...{graph,selected,select,surfaces,setSurfaces,colors,setColors}}/>
    <AssemblyViewport {...{model,graph,selected,select,surfaces,colors}}/>
    <AssemblyProperties owner={tabs?.settings.enabled && connection?.instruction ? tabOwner(connection,tabs) ?? 'Removed' : undefined} {...{connection,panel,report,select,openFlat}}/>
  </div>
}
