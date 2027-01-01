import { useMemo } from 'react'
import { buildAssemblyGraph } from './assemblyGraph'
import { preparePanels } from './fabricationPatterns'
import { groupPatterns } from './patternGrouping'
import { cuttingPattern } from './cuttingPatterns'
import { printLayout } from './printLayout'
import { settingsError } from './exportSettings'
import ExportControls from './ExportControls'
import ExportProperties from './ExportProperties'
import PrintPreview from './PrintPreview'
import type { ExportSettings, Sculpture, TabSession } from './types'

type Props = {model:Sculpture, selected:string, select:(id:string) => void, tabs:TabSession,
  settings:ExportSettings, change:(o:ExportSettings) => void}

export default function ExportWorkspace({model,selected,select,tabs,settings,change}:Props) {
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
  const result = useMemo(() => {
    const error = settingsError({tabs,output:settings})
    if (error) return error
    if (typeof data === 'string') return data
    try {
      const {graph,patterns,panels,byPanel} = data
      const unique = settings.scope === 'Selected pattern' || settings.scope === 'All unique patterns'
      const source = settings.scope === 'All unique patterns' ? patterns.map(p => p.representative) :
        settings.scope === 'All panels' ? panels : panels.filter(p => p.id === current)
      const cuts = source.map(panel => {
        const group = byPanel.get(panel.id)!
        return cuttingPattern(panel,group.code,unique ? group.panels.length : 1,graph,settings)
      })
      return {cuts,layout:printLayout(cuts,settings)}
    } catch (e) { return e instanceof Error ? e.message : 'Cannot prepare patterns.' }
  },[current,data,tabs,settings])
  return <div className="grid min-h-0 gap-3 text-sm xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <ExportControls {...{settings,change,current,select}} panelIds={ids}/>
    {typeof result === 'string' ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{result}</p> :
      <>
        <PrintPreview key={current+settings.scope+settings.paper+settings.orientation} layout={result.layout} settings={settings}/>
        <ExportProperties material={tabs.settings.enabled ? tabs.material : undefined} patterns={result.cuts} layout={result.layout} settings={settings}/>
      </>}
  </div>
}
