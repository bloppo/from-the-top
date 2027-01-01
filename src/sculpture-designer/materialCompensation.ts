import { calculateBend } from './bendCalculations'
import { insidePanel } from './compensationValidation'
import { makeTab, tabPoint } from './tabGeometry'
import type { FlatEdge, FlatPanel, FoldInstruction, JoiningTab, MaterialProfile } from './types'

export function compensate(panel:FlatPanel,edge:FlatEdge,tab:JoiningTab,fold:FoldInstruction,m:MaterialProfile):JoiningTab {
  if (!m.enabled || tab.error || fold.direction === 'Flat') return tab
  try {
    const bend = calculateBend(fold.foldDegrees,tab.dimensions.depth,m)
    const adjusted = makeTab(edge,{...tab.dimensions,depth:bend.depth})
    const g = adjusted.geometry
    if (!g) return {...tab,error:adjusted.error ?? 'Invalid developed outline.'}
    // The nominal root stays on the original panel. A positive shift puts
    // the fold in the tapered extension, so clip its ends to the new sides.
    const inset = tab.dimensions.shape === 'Rectangular' ? 0 :
      Math.max(0,bend.shift)*Math.tan(tab.dimensions.taper*Math.PI/180)
    const trim = tab.dimensions.clearance+inset
    const a = tabPoint(edge,trim,bend.shift), b = tabPoint(edge,edge.length-trim,bend.shift)
    if (bend.shift < 0 && (!insidePanel(panel,a) || !insidePanel(panel,b))) {
      throw new Error('Fold leaves the panel. Increase end clearance.')
    }
    const hinge = edge.length-2*trim
    if (hinge <= 0 || bend.shift >= bend.depth) throw new Error('Collapsed fold line.')
    return {...tab,bend,direction:fold.direction,geometry:{...g,fold:[a,b],hinge}}
  } catch (e) {
    return {...tab,error:e instanceof Error ? e.message : 'Unsupported compensation.'}
  }
}
