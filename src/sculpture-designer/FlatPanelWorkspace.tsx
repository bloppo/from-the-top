import { useMemo, useState } from 'react'
import { developPanel } from './panelDevelopment'
import { buildAssemblyGraph } from './assemblyGraph'
import { groupPatterns } from './patternGrouping'
import FlatPanelViewer from './FlatPanelViewer'
import FlatPanelControls from './FlatPanelControls'
import PatternLibrary from './PatternLibrary'
import PatternProperties from './PatternProperties'
import { defaultMaterial } from './materialProfiles'
import { defaultTabs } from './tabAssignment'
import { fabricate, tabTotals } from './fabricationPatterns'
import TabProperties from './TabProperties'
import type { Sculpture, DevelopmentSettings, TabSession } from './types'

type Props = { openExport?:(id:string) => void, tabs?:TabSession, setTabs?:(tabs:TabSession) => void, model: Sculpture, selected: string, select: (id:string) => void, library: boolean, openAssembly?:(id:string) => void }

export default function FlatPanelWorkspace({model,selected,select,library,openAssembly,openExport,tabs,setTabs}: Props) {
  const [local,setLocal] = useState(defaultTabs)
  const session = tabs ?? local
  const update = setTabs ?? setLocal
  const [active,pick] = useState(selected.startsWith('E') ? selected : '')
  const graph = useMemo(() => buildAssemblyGraph(model),[model])
  const [settings, change] = useState<DevelopmentSettings>({
    grid:true,labels:true,dimensions:true,angles:false,neighbors:false,folds:false
  })
  const developed = useMemo(() => {
    try {
      return model.panels.map(developPanel)
    } catch (error) {
      return error instanceof Error ? error.message : 'Unable to develop panels.'
    }
  },[model])
  const result = useMemo(() => {
    if (typeof developed === 'string') return developed
    const panels = developed.map(p => fabricate(p,graph,session))
    return {...groupPatterns(panels),panels,index:new Map(panels.map(p => [p.id,p])),totals:tabTotals(panels)}
  },[developed,graph,session])
  if (typeof result === 'string') return <p role="alert">{result} Check the geometry in 3D Model.</p>
  const {patterns,panels,index,byPanel,totalArea,totalPerimeter,totals} = result
  const source = model.edges.find(e => e.id === selected)?.panels[0]?.id
  const panel = index.get(source ?? selected) ?? panels[0]
  const pattern = byPanel.get(panel.id)!
  const material = session.material ?? defaultMaterial
  const nominal = material.enabled && session.settings.enabled ?
    fabricate(panel,graph,{...session,material:undefined}).fabrication : undefined
  return <div className="grid min-h-0 gap-3 text-sm tabular-nums xl:flex-1 xl:grid-cols-[16rem_minmax(0,1fr)_17rem]">
    <aside className="space-y-4 overflow-auto rounded-xl border border-slate-200 bg-white p-3">
      <FlatPanelControls material={material} setMaterial={next => update({...session,material:next})} {...{settings,change}} tabs={session.settings} setTabs={next => update({...session,settings:next})}/>
      <PatternLibrary key={String(library)} {...{library,patterns,panels,byPanel,panel,pattern,select,openExport}}/>
    </aside>
    <FlatPanelViewer material={material} nominal={nominal} key={panel.id} tabs={session.settings} {...{panel,settings,selected,select,graph,active,pick}}/>
    <aside className="space-y-4 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
      <section className="rounded-lg bg-blue-50 p-3 text-blue-950">
        <h2 className="font-semibold">Material estimate</h2>
        {nominal && <p>{material.name} · {material.thickness} mm · Compensated</p>}
        <p>{panels.length} panels · {patterns.length} unique {patterns.length === 1 ? 'pattern' : 'patterns'}</p>
        {session.settings.enabled ? <>
          <p>Panels {totalArea.toFixed(2)} mm²</p>
          <p>{totals.count} tabs · {totals.tabArea.toFixed(2)} mm²</p>
          <p>Total {(totalArea+totals.tabArea).toFixed(2)} mm²</p>
          <p>Cut {totals.cutLength.toFixed(2)} mm</p>
          <p>Fold {totals.foldLength.toFixed(2)} mm</p>
          <p className={totals.invalid ? 'font-semibold text-red-800' : ''}>{totals.invalid} invalid {totals.invalid === 1 ? 'tab' : 'tabs'}</p>
          <small>Excludes invalid tabs and waste.</small>
        </> : <>
        <p>{totalArea.toFixed(2)} mm² ({(totalArea/1e6).toFixed(6)} m²)</p>
        <p>{totalPerimeter.toFixed(2)} mm total perimeter</p>
        <p className="mt-1 text-xs">Each panel counted separately. Excludes tabs and waste.</p>
        </>}
      </section>
      {session.settings.enabled && <TabProperties {...{panel,graph,session,active,pick,select}} change={update}/>}
      <PatternProperties nominal={nominal} {...{panel,pattern,select,graph,openAssembly}}/>
    </aside>
  </div>
}
