import type { FlatEdge, JoiningTab, TabDimensions } from './types'

export function tabPoint(edge:FlatEdge,along:number,out:number) {
  const dx = (edge.end.x-edge.start.x)/edge.length
  const dy = (edge.end.y-edge.start.y)/edge.length
  // Developed boundaries run counterclockwise. Their right normal points out.
  return {x:edge.start.x+along*dx+out*dy,y:edge.start.y+along*dy-out*dx}
}

export function makeTab(edge:FlatEdge, dimensions:TabDimensions):JoiningTab {
  const {depth,clearance,taper,shape} = dimensions
  const tab = {edgeId:edge.id,dimensions}
  if (![depth,clearance,taper].every(Number.isFinite) || depth <= 0 || clearance < 0 ||
      taper < 0 || taper >= 90) return {...tab,error:'Check depth, clearance and taper.'}
  const inset = shape === 'Rectangular' ? 0 : depth*Math.tan(taper*Math.PI/180)
  const hinge = edge.length-2*clearance
  const outer = hinge-2*inset
  if (!(outer > 1e-9)) return {...tab,error:'Edge too short. Reduce clearance, depth or taper.'}
  const at = (along:number,out:number) => tabPoint(edge,along,out)
  const points = [at(clearance,0),at(clearance+inset,depth),
    at(edge.length-clearance-inset,depth),at(edge.length-clearance,0)]
  const area = (hinge+outer)*depth/2
  const cutDelta = 2*Math.hypot(depth,inset)+outer-hinge
  if (!Number.isFinite(area+cutDelta)) return {...tab,error:'Dimensions too large.'}
  return {...tab,geometry:{points,area,hinge,cutDelta}}
}
