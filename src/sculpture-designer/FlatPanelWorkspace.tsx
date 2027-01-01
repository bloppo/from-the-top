import { useMemo, useState } from 'react'
import { developPanel } from './panelDevelopment'
import { buildAssemblyGraph } from './assemblyGraph'
import { groupPatterns } from './patternGrouping'
import FlatPanelViewer from './FlatPanelViewer'
import FlatPanelControls from './FlatPanelControls'
import PatternLibrary from './PatternLibrary'
import PatternProperties from './PatternProperties'
import type { Sculpture, DevelopmentSettings } from './types'

type Props = { model: Sculpture, selected: string, select: (id:string) => void, library: boolean, openAssembly?:(id:string) => void }

export default function FlatPanelWorkspace({model,selected,select,library,openAssembly}: Props) {
  const graph = useMemo(() => buildAssemblyGraph(model),[model])
  const [settings, change] = useState<DevelopmentSettings>({
    grid:true,labels:true,dimensions:true,angles:false,neighbors:false,folds:false
  })
  const result = useMemo(() => {
    try {
      const panels = model.panels.map(developPanel)
      return {...groupPatterns(panels),panels,index:new Map(panels.map(p => [p.id,p]))}
    } catch (error) {
      return error instanceof Error ? error.message : 'Unable to develop panels.'
    }
  },[model])
  if (typeof result === 'string') return <p role="alert">{result} Check the geometry in 3D Model.</p>
  const {patterns,panels,index,byPanel,totalArea,totalPerimeter} = result
  const source = model.edges.find(e => e.id === selected)?.panels[0]?.id
  const panel = index.get(source ?? selected) ?? panels[0]
  const pattern = byPanel.get(panel.id)!
  return <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[16rem_minmax(0,1fr)_17rem]">
    <aside className="space-y-4 overflow-auto rounded-xl border border-slate-200 bg-white p-3">
      <FlatPanelControls {...{settings,change}}/>
      <PatternLibrary key={String(library)} {...{library,patterns,panels,byPanel,panel,pattern,select}}/>
    </aside>
    <FlatPanelViewer key={panel.id} {...{panel,settings,selected,select,graph}}/>
    <aside className="space-y-4 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
      <section className="rounded-lg bg-blue-50 p-3 text-blue-950">
        <h2 className="font-semibold">Material estimate</h2>
        <p>{panels.length} panels · {patterns.length} unique {patterns.length === 1 ? 'pattern' : 'patterns'}</p>
        <p>{totalArea.toFixed(2)} mm² ({(totalArea/1e6).toFixed(6)} m²)</p>
        <p>{totalPerimeter.toFixed(2)} mm total perimeter</p>
        <p className="mt-1 text-xs">Each panel counted separately. Excludes tabs and waste.</p>
      </section>
      <PatternProperties {...{panel,pattern,select,graph,openAssembly}}/>
    </aside>
  </div>
}
