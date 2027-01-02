import { buildAssemblyGraph } from './assemblyGraph'
import { preparePanels } from './fabricationPatterns'
import { groupPatterns } from './patternGrouping'
import { generateGussets } from './gussetGeneration'
import { generateRibs } from './ribGeneration'
import { validateGussets, validateRibs } from './exportValidation'
import { cuttingPattern, gussetCut, ribCut } from './cuttingPatterns'
import type { Sculpture, TabSession, ExportSettings, Gusset, Rib, NestingSettings } from './types'
import { defaultMaterial } from './materialProfiles'
import { settingsError } from './exportSettings'

export function prepareInventory(model:Sculpture,tabs:TabSession) {
  const graph = buildAssemblyGraph(model)
  const panels = preparePanels(model,graph,tabs)
  return {graph,panels,...groupPatterns(panels)}
}

export function inventoryCuts(data:ReturnType<typeof prepareInventory>,settings:ExportSettings,current:string,
  supports?:ReturnType<typeof generateGussets>,chosen?:Gusset,frame?:ReturnType<typeof generateRibs>,chosenRib?:Rib) {
  const complete = settings.scope === 'Complete fabrication set'
  const onlyGussets = settings.scope.toLowerCase().includes('gusset')
  const onlyRibs = settings.scope.toLowerCase().includes('rib')
  const {graph,patterns,panels,byPanel} = data
  const unique = settings.scope === 'Selected pattern' || settings.scope === 'All unique patterns'
  const source = onlyGussets || onlyRibs ? [] : settings.scope === 'All unique patterns' ? patterns.map(p => p.representative) :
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
  if (frame) {
    if (frame.error) throw new Error(frame.error)
    const single = settings.scope === 'Selected rib'
    const items = single ? (chosenRib ? [chosenRib] : []) : frame.items
    if (!complete || items.length) validateRibs(items)
    for (const pattern of frame.patterns) {
      if (settings.scope === 'Unique rib patterns') {
        cuts.push(ribCut(pattern.items[0],pattern.code,pattern.items.length,settings))
      } else {
        for (const r of pattern.items) if (!single || r === chosenRib) cuts.push(ribCut(r,pattern.code,1,settings))
      }
    }
  }
  return cuts
}

export function stockParts(model:Sculpture,tabs:TabSession,output:ExportSettings,sheet:NestingSettings) {
  const error = settingsError({tabs,output,sheet})
  if (error) throw new Error(error)
  const data = prepareInventory(model,tabs)
  const supports = tabs.gussets?.enabled ? generateGussets(model,tabs) : undefined
  const frame = tabs.ribs?.enabled ? generateRibs(model,tabs,supports) : undefined
  const scope = sheet.stock==='Panels' ? 'All panels' : sheet.stock==='Gussets' ? 'All gussets' :
    sheet.stock==='Ribs' ? 'All ribs' : 'Complete fabrication set'
  const cuts = inventoryCuts(data,{...output,scope},'',scope==='All panels'||scope==='All ribs' ? undefined : supports,
    undefined,scope==='All panels'||scope==='All gussets' ? undefined : frame)
  if (!cuts.length) throw new Error('No parts available. Enable the selected components first.')
  const material = tabs.material ?? defaultMaterial
  return cuts.map(cut => ({
    cut, stock:material.name+' · '+(cut.rib?.thickness ?? cut.gusset?.thickness ?? material.thickness)+' mm'
  }))
}
