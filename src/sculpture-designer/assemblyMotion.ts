import { cross, dot, scale, subtract } from './geometry'
import type { AssemblyStep, Point } from './types'

export function approach(step:AssemblyStep):Point {
  if (step.panel) return step.panel.normal
  if (step.rib) {
    const axis:Point = [0,0,0]
    axis[step.rib.axis] = step.rib.station<0 ? -1 : 1
    return axis
  }
  if (step.gusset) return scale(step.gusset.edge.panels[0].normal,-1)
  return [0,0,0]
}

// Rotate from the fixed neighbor's plane to the design pose about the shared edge.
export function motion(step:AssemblyStep,progress:number) {
  const t = Math.min(1,Math.max(0,progress))
  const remaining = 1-t*t*(3-2*t)
  const {panel,connection} = step
  if (panel && connection) {
    const edge = connection.edge
    const other = edge.panels.find(p => p!==panel)!
    const delta = subtract(edge.end.position,edge.start.position)
    const axis = scale(delta,1/Math.hypot(...delta))
    const angle = Math.atan2(dot(axis,cross(panel.normal,other.normal)),dot(panel.normal,other.normal))
    if (Math.abs(angle)>1e-8) return {pivot:edge.start.position,axis,angle:angle*remaining}
  }
  return {offset:scale(approach(step),remaining*0.55)}
}
