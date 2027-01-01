import { developPanel } from './panelDevelopment'
import type { Sculpture } from './types'
import { tabOwner } from './tabAssignment'
import { compensate } from './materialCompensation'
import { makeTab } from './tabGeometry'
import { checkTabs } from './tabValidation'
import type { AssemblyGraph, FlatPanel, JoiningTab, Point2D, TabSession, TabValidationReport } from './types'

export function preparePanels(model:Sculpture,graph:AssemblyGraph,tabs:TabSession) {
  return model.panels.map(p => fabricate(developPanel(p),graph,tabs))
}

export function fabricate(panel:FlatPanel, graph:AssemblyGraph, session:TabSession):FlatPanel {
  if (!session.settings.enabled) return panel
  const tabs = panel.edges.map(edge => {
    const connection = graph.byEdge.get(edge.id)!
    if (tabOwner(connection,session) !== panel.id) return
    const tab = makeTab(edge,session.overrides[edge.id]?.dimensions ?? session.settings)
    return session.material?.enabled && connection.instruction ?
      compensate(panel,edge,tab,connection.instruction,session.material) : tab
  })
  checkTabs(tabs.filter((t):t is JoiningTab => !!t))
  const outline:Point2D[] = []
  let count = 0, invalid = 0, tabArea = 0, foldLength = 0, cutLength = panel.perimeter
  panel.edges.forEach((edge,i) => {
    outline.push(edge.start)
    const tab = tabs[i]
    if (!tab) return
    if (tab.error || !tab.geometry) { invalid++; return }
    count++
    tabArea += tab.geometry.area
    foldLength += tab.geometry.hinge
    cutLength += tab.geometry.cutDelta
    outline.push(...tab.geometry.points)
  })
  const xs = outline.map(v => v.x), ys = outline.map(v => v.y)
  const minX = Math.min(...xs), minY = Math.min(...ys)
  return {...panel,fabrication:{tabs,outline,tabArea,count,invalid,foldLength,cutLength,minX,minY,
    width:Math.max(...xs)-minX,height:Math.max(...ys)-minY}}
}

export function tabTotals(panels:FlatPanel[]):TabValidationReport {
  const totals = {count:0,invalid:0,tabArea:0,foldLength:0,cutLength:0}
  for (const {fabrication:f} of panels) {
    if (!f) continue
    totals.count += f.count
    totals.invalid += f.invalid
    totals.tabArea += f.tabArea
    totals.foldLength += f.foldLength
    totals.cutLength += f.cutLength
  }
  return totals
}
