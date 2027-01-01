import { useMemo } from 'react'
import { buildAssemblyGraph } from './assemblyGraph'
import { preparePanels } from './fabricationPatterns'
import { groupPatterns } from './patternGrouping'
import { generateGussets } from './gussetGeneration'
import { validateGussets } from './exportValidation'
import { cuttingPattern, gussetCut } from './cuttingPatterns'
import { printLayout } from './printLayout'
import { settingsError } from './exportSettings'
import ExportControls from './ExportControls'
import ExportProperties from './ExportProperties'
import PrintPreview from './PrintPreview'
import type { ExportSettings, Sculpture, TabSession } from './types'

type Props = {gusset?:string,setGusset?:(id:string) => void,model:Sculpture, selected:string, select:(id:string) => void, tabs:TabSession,
  settings:ExportSettings, change:(o:ExportSettings) => void}

export default function ExportWorkspace({model,selected,select,tabs,settings,change,gusset,setGusset}:Props) {
  const data = useMemo(() => {
    try {
      const graph = buildAssemblyGraph(model)
      const panels = preparePanels(model,graph,tabs)
      return {graph,panels,...groupPatterns(panels)}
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
  const result = useMemo(() => {
    const error = settingsError({tabs,output:settings})
    if (error) return error
    if (typeof data === 'string') return data
    try {
      const {graph,patterns,panels,byPanel} = data
      const unique = settings.scope === 'Selected pattern' || settings.scope === 'All unique patterns'
      const source = onlyGussets ? [] : settings.scope === 'All unique patterns' ? patterns.map(p => p.representative) :
        settings.scope === 'All panels' || complete ? panels : panels.filter(p => p.id === current)
      const cuts = source.map(panel => {
        const group = byPanel.get(panel.id)!
        return cuttingPattern(panel,group.code,unique ? group.panels.length : 1,graph,settings)
      })
      if (supports) {
        if (supports.error) throw new Error(supports.error)
        const single = settings.scope === 'Selected gusset'
        const items = single ? (chosen ? [chosen] : []) : supports.items
        if (!complete || items.length) validateGussets(items)
        const codes = new Map(supports.patterns.flatMap(p => p.items.map(g => [g.id,p.code] as const)))
        if (settings.scope === 'Unique gusset patterns') {
          for (const p of supports.patterns) cuts.push(gussetCut(p.items[0],p.code,p.items.length,settings))
        } else {
          for (const g of items) cuts.push(gussetCut(g,codes.get(g.id)!,1,settings))
        }
      }
      return {cuts,layout:printLayout(cuts,settings)}
    } catch (e) { return e instanceof Error ? e.message : 'Cannot prepare patterns.' }
  },[current,data,tabs,settings,onlyGussets,complete,supports,chosen])
  return <div className="grid min-h-0 gap-3 text-sm xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <ExportControls settings={settings} change={change} current={onlyGussets ? chosen?.id ?? '' : current}
      select={onlyGussets && setGusset ? setGusset : select} panelIds={onlyGussets ? supports?.items.map(g => g.id) ?? [] : ids}/>
    {typeof result === 'string' ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{result}</p> :
      <>
        <PrintPreview key={current+settings.scope+settings.paper+settings.orientation} layout={result.layout} settings={settings}/>
        <ExportProperties skipped={supports?.concave.length} material={tabs.settings.enabled ? tabs.material : undefined} patterns={result.cuts} layout={result.layout} settings={settings}/>
      </>}
  </div>
}
