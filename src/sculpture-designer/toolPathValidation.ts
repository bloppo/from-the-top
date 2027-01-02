import { signedArea } from './ribOffsets'
import type { Point2D as P } from './types'

const tolerance = 1e-6
function side(a:P,b:P,p:P) {
  const cross = (b.x-a.x)*(p.y-a.y)-(p.x-a.x)*(b.y-a.y)
  return Math.abs(cross)<=tolerance*Math.hypot(b.x-a.x,b.y-a.y) ? 0 : Math.sign(cross)
}
function meets(a:P,b:P,c:P,d:P) {
  if (Math.max(a.x,b.x)+tolerance<Math.min(c.x,d.x) || Math.max(c.x,d.x)+tolerance<Math.min(a.x,b.x) ||
      Math.max(a.y,b.y)+tolerance<Math.min(c.y,d.y) || Math.max(c.y,d.y)+tolerance<Math.min(a.y,b.y)) return false
  return side(a,b,c)*side(a,b,d)<=0 && side(c,d,a)*side(c,d,b)<=0
}
export function inside(p:P,ring:P[]) {
  let result = false
  ring.forEach((a,i) => {
    const b = ring[(i+1)%ring.length]
    if ((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) result = !result
  })
  return result
}
function touches(a:P[],b:P[]) {
  return a.some((p,i) => b.some((q,j) => meets(p,a[(i+1)%a.length],q,b[(j+1)%b.length])))
}

// CuttingPattern rings have an implicit closing segment. Scores are deliberately open.
export function validateContours(outer:P[],holes:P[][]) {
  for (const ring of [outer,...holes]) {
    if (ring.length<3 || ring.some(p => !Number.isFinite(p.x+p.y)) || !(Math.abs(signedArea(ring))>1e-8))
      throw new Error('Degenerate or incomplete contour.')
    for (let i=0;i<ring.length;i++) {
      const a = ring[i], b = ring[(i+1)%ring.length], c = ring[(i+2)%ring.length]
      if (Math.hypot(a.x-b.x,a.y-b.y)<=tolerance ||
          (!side(a,b,c) && (a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y)>0))
        throw new Error('Duplicate or reversed cutting segment.')
      for (let j=i+2;j<ring.length;j++) {
        if (i===0 && j===ring.length-1) continue
        if (meets(a,b,ring[j],ring[(j+1)%ring.length])) throw new Error('Self-intersecting contour.')
      }
    }
  }
  holes.forEach((h,i) => {
    if (!inside(h[0],outer) || touches(h,outer)) throw new Error('Opening crosses the exterior.')
    for (const other of holes.slice(0,i)) {
      if (inside(h[0],other) || inside(other[0],h) || touches(h,other)) throw new Error('Duplicate or overlapping openings.')
    }
  })
}

export function extents(points:P[]) {
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity
  for (const p of points) {
    x=Math.min(x,p.x)
    y=Math.min(y,p.y)
    right=Math.max(right,p.x)
    bottom=Math.max(bottom,p.y)
  }
  return {x,y,width:right-x,height:bottom-y}
}
