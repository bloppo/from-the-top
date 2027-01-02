import type { ContourRegion, Point2D as P, SilhouetteSettings } from './types'
import { extents } from './toolPathValidation'

function distance(p:P,a:P,b:P) {
  const x=b.x-a.x,y=b.y-a.y
  const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y || 1)))
  return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y)
}

// Iterative Douglas-Peucker on a closed loop, split at the farthest vertex.
export function simplifyLoop(points:P[],tolerance:number) {
  const path = [...points,points[0]]
  const keep = new Set([0])
  const stack = [[0,points.length]]
  let work=0
  while (stack.length) {
    const [a,b]=stack.pop()!
    let best=tolerance, at=-1
    for (let i=a+1;i<b;i++) {
      if (++work>10000000) throw new Error('Outline too complex. Increase simplification or reduce image noise.')
      const d = distance(path[i],path[a],path[b])
      if (d>best) {at=i;best=d}
    }
    if (at>=0) {
      keep.add(at)
      stack.push([a,at],[at,b])
    }
  }
  return keep.size<3 ? points : points.filter((_,i) => keep.has(i))
}

function smoothLoop(path:P[],passes:number) {
  // Keep each pass local to avoid rounding away long straight runs.
  for (let pass=0;pass<passes;pass++) {
    path = path.map((p,i) => {
      const a=path[(i+path.length-1)%path.length], b=path[(i+1)%path.length]
      const weight = (q:P) => Math.min(.2,.25/(Math.hypot(q.x-p.x,q.y-p.y)||1))
      const u=weight(a),v=weight(b)
      return {x:p.x+(a.x-p.x)*u+(b.x-p.x)*v,y:p.y+(a.y-p.y)*u+(b.y-p.y)*v}
    })
  }
  return path
}

export function cleanRegions(raw:ContourRegion[],s:SilhouetteSettings,aspectCorrection=1) {
  const bounds = (regions:ContourRegion[]) => extents(regions.flatMap(r => r.outer))
  const original = bounds(raw)
  const tolerance = s.tolerance*original.width/s.width
  const clean = (ring:P[]) => simplifyLoop(smoothLoop(ring,s.smoothing)
    .map(p => ({x:p.x,y:p.y*aspectCorrection})),tolerance)
  const regions = raw.map(r => ({outer:clean(r.outer),holes:r.holes.map(clean)}))
  const box = bounds(regions)
  // Restore the selected mask's physical bounds after smoothing the extrema.
  const height = s.width*original.height*aspectCorrection/original.width
  if (!(box.width>0 && box.height>0)) throw new Error('Outline collapsed. Reduce smoothing or simplification.')
  const project = (p:P) => ({x:((p.x-box.x)/box.width-.5)*s.width,y:(.5-(p.y-box.y)/box.height)*height})
  return regions.map(r => ({outer:r.outer.map(project).reverse(),holes:r.holes.map(h => h.map(project).reverse())}))
}
