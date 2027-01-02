import { signedArea } from './ribOffsets'
import { inside, validateContours } from './toolPathValidation'
import { workingLimit } from './meshValidation'
import type { ContourRegion, Point2D as P } from './types'

function intersects(a:P[],b:P[]) {
  const side = (p:P,q:P,r:P) => Math.sign((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x))
  return a.some((p,i) => {
    const q=a[(i+1)%a.length]
    return b.some((r,j) => {
      const t=b[(j+1)%b.length]
      return Math.max(p.x,q.x)>=Math.min(r.x,t.x) && Math.max(r.x,t.x)>=Math.min(p.x,q.x) &&
        Math.max(p.y,q.y)>=Math.min(r.y,t.y) && Math.max(r.y,t.y)>=Math.min(p.y,q.y) &&
        side(p,q,r)*side(p,q,t)<=0 && side(r,t,p)*side(r,t,q)<=0
    })
  })
}

function occupies(p:P,r:ContourRegion) {
  return inside(p,r.outer) && !r.holes.some(h => inside(p,h))
}

export function validateRegions(regions:ContourRegion[]) {
  if (!regions.length) throw new Error('No closed foreground regions.')
  let vertices=0, openings=0
  for (const r of regions) {
    vertices+=r.outer.length+r.holes.reduce((sum,h) => sum+h.length,0)
    openings+=r.holes.length
  }
  const panels=4*(vertices+openings-regions.length)
  if (panels>workingLimit) throw new Error('Over 10,000 panels. Increase simplification or select fewer regions.')
  regions.forEach((r,i) => {
    validateContours(r.outer,r.holes)
    if (signedArea(r.outer)<=0 || r.holes.some(h => signedArea(h)>=0))
      throw new Error('Contour orientation changed. Reduce smoothing or simplification.')
    for (let j=0;j<i;j++) {
      const other=regions[j]
      if (occupies(r.outer[0],other) || occupies(other.outer[0],r) ||
        [r.outer,...r.holes].some(a => [other.outer,...other.holes].some(b => intersects(a,b))))
        throw new Error('Regions touch or overlap. Adjust the threshold or choose the largest region.')
    }
  })
  return {vertices,openings,panels}
}
