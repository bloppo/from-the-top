import { materialError } from './compensationValidation'
import type { BendResult, MaterialProfile } from './types'

export function calculateBend(degrees:number,depth:number,m:MaterialProfile):BendResult {
  const error = materialError(m)
  if (error) throw new Error(error)
  const angle = Math.abs(degrees)*Math.PI/180
  if (!Number.isFinite(angle) || angle >= Math.PI) throw new Error('Unsupported bend angle.')
  if (!Number.isFinite(depth) || depth <= 0) throw new Error('Invalid flange depth.')
  if (!angle) return {inside:0,outside:0,allowance:0,deduction:0,shift:0,depth}
  const tangent = Math.tan(angle/2)
  const inside = m.radius*tangent, outside = (m.radius+m.thickness)*tangent
  const setback = m.reference === 'Outside' ? outside : inside
  const allowance = angle*(m.radius+m.kFactor*m.thickness)+m.correction
  const deduction = 2*setback-allowance
  const developed = depth-deduction
  if (!Number.isFinite(inside+outside+allowance+developed) || allowance <= 0) {
    throw new Error('Bend allowance must be positive and finite.')
  }
  if (depth <= setback || developed <= 0) throw new Error('Flange too short for this bend.')
  // From the virtual corner to the middle of the developed neutral-axis arc.
  return {inside,outside,allowance,deduction,shift:-deduction/2,depth:developed}
}
