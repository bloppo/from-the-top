import { bounds, cross, dot, edgeLength, scale, subtract } from './geometry'
import type { Gusset, Panel, Point } from './types'

const eps = 1e-7
export function fitError(g:Gusset,clearance:number) {
  if (g.geometry.height < eps || g.geometry.width < eps || g.points.some(p => !p.every(Number.isFinite))) {
    return 'Degenerate profile.'
  }
  if (Math.min(g.station,edgeLength(g.edge)-g.station) < clearance+g.thickness/2-eps) {
    return 'Insufficient end clearance for stock.'
  }
  // Projection onto each supporting plane preserves the signed edge distances.
  for (const [i,panel] of g.edge.panels.entries()) {
    const n = g.geometry.outline.length
    const contact = i === 0 ? [1,2] : [0,n-1]
    for (const j of contact) for (const index of [j,j+n]) {
      for (const {edge,reversed} of panel.boundary) {
        const tangent = subtract(edge.end.position,edge.start.position)
        const side = dot(cross(tangent,subtract(g.points[index],edge.start.position)),panel.normal)
        if ((reversed ? -side : side) < -eps*edgeLength(edge)) return 'Contact extends beyond '+panel.id+'.'
      }
    }
  }
}

export function prismBounds(points:Point[]) {
  const {center,size} = bounds(points)
  const half = scale(size,0.5)
  return {center,low:subtract(center,half),high:subtract(center,scale(half,-1))}
}

function body(points:Point[],axis:Point,gusset?:Gusset,panel?:Panel) {
  const n = points.length/2
  const sides = points.slice(0,n).map((p,i) => subtract(points[(i+1)%n],p))
  return {points,...prismBounds(points),
    normals:[axis,...sides.map(v => cross(axis,v))],edges:[axis,...sides],gusset,panel}
}
type Body = ReturnType<typeof body>

// Separating axes for two convex prisms. Touching at a face is allowed.
function intersects(a:Body,b:Body) {
  function separates(axis:Point) {
    const length = Math.hypot(...axis)
    if (length < 1e-12) return false
    const x = a.points.map(p => dot(p,axis)), y = b.points.map(p => dot(p,axis))
    return Math.max(...x) <= Math.min(...y)+eps*length || Math.max(...y) <= Math.min(...x)+eps*length
  }
  if (a.normals.some(separates) || b.normals.some(separates)) return false
  return !a.edges.some(u => b.edges.some(v => separates(cross(u,v))))
}

export function checkInterference(items:Gusset[],panels:Panel[],skin:number) {
  const bodies = items.filter(g => !g.error).map(g =>
    body(g.points,subtract(g.edge.end.position,g.edge.start.position),g))
  if (!bodies.length) return
  for (const p of panels) {
    const face = p.vertices.map(v => v.position)
    bodies.push(body([...face,...face.map(v => subtract(v,scale(p.normal,skin)))],p.normal,undefined,p))
  }
  // Sweep along the largest span before detailed prism tests.
  const {size} = bounds(bodies.map(b => b.center))
  const axis = size.indexOf(Math.max(...size))
  bodies.sort((a,b) => a.low[axis]-b.low[axis])
  for (let i=0;i<bodies.length;i++) {
    const a = bodies[i]
    for (let j=i+1;j<bodies.length;j++) {
      const b = bodies[j]
      if (b.low[axis] >= a.high[axis]-eps) break
      const g = a.gusset ?? b.gusset
      const p = a.panel ?? b.panel
      if (!g || (p && g.edge.panels.includes(p))) continue
      if (a.low.some((v,k) => v >= b.high[k]-eps || b.low[k] >= a.high[k]-eps)) continue
      if (!intersects(a,b)) continue
      if (p) g.warning = 'Possible interference with '+p.id+'.'
      else if (a.gusset && b.gusset) {
        a.gusset.error = 'Overlaps '+b.gusset.id
        b.gusset.error = 'Overlaps '+a.gusset.id
      }
    }
  }
}
