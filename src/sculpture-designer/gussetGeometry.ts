import type { GussetGeometry, GussetSettings } from './types'

export function gussetGeometry(angle:number,s:GussetSettings):GussetGeometry {
  if (!(angle > 0 && angle < 180)) throw new Error('Expected a convex joint.')
  const half = angle*Math.PI/360
  const contact = s.contact, relief = s.shape === 'Truncated' ? s.relief : 0
  const outer = contact+relief
  const x = outer*Math.sin(half), y = outer*Math.cos(half)
  const tip = relief*Math.sin(half), height = contact*Math.cos(half)
  // Origin is the intersection of the two inner face planes.
  const outline = [{x:-x,y},{x,y},{x:tip,y:y-height}]
  if (relief) outline.push({x:-tip,y:y-height})
  return {angle,contact,relief,outline,width:2*x,height,area:(x+tip)*height,perimeter:2*(x+tip+contact)}
}
