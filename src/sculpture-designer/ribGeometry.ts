import { dot, scale, subtract } from './geometry'
import { clip, oneContour, positive, signedArea } from './ribOffsets'
import type { Point, Point2D, RibPlane, Sculpture } from './types'

const eps = 1e-7
function section(model:Sculpture,r:RibPlane) {
  const links = new Map<string,Set<string>>(), points = new Map<string,Point2D>()
  const panels:string[] = []
  for (const p of model.panels) {
    const hits = new Set<string>()
    for (const {edge} of p.boundary) {
      const a = edge.start.position,b = edge.end.position
      const da = a[r.axis]-r.station, db = b[r.axis]-r.station
      if (Math.abs(da) < eps) {
        hits.add(edge.start.id)
        points.set(edge.start.id,{x:a[r.u],y:a[r.v]})
      }
      if (Math.abs(db) < eps) {
        hits.add(edge.end.id)
        points.set(edge.end.id,{x:b[r.u],y:b[r.v]})
      }
      if (Math.abs(da) >= eps && Math.abs(db) >= eps && da*db < 0) {
        const t = da/(da-db)
        points.set(edge.id,{x:a[r.u]+t*(b[r.u]-a[r.u]),y:a[r.v]+t*(b[r.v]-a[r.v])})
        hits.add(edge.id)
      }
    }
    if (hits.size > 2) throw new Error('Plane coincides with a panel. Move the rib.')
    if (hits.size !== 2) continue
    panels.push(p.id)
    const [a,b] = [...hits]
    if (!links.has(a)) links.set(a,new Set())
    if (!links.has(b)) links.set(b,new Set())
    links.get(a)!.add(b)
    links.get(b)!.add(a)
  }
  if (links.size < 3 || [...links.values()].some(n => n.size !== 2)) throw new Error('Open or ambiguous section. Move the rib.')
  const first = [...links.keys()][0], path:Point2D[] = []
  let previous = '', current = first
  do {
    path.push(points.get(current)!)
    const next = [...links.get(current)!].find(id => id !== previous)!
    previous = current
    current = next
  } while (current !== first && path.length <= links.size)
  if (path.length !== links.size) throw new Error('Multiple section loops. Choose a different position.')
  return {path:positive(path),panels}
}

// Clip the central section to the inner face half-spaces at both stock faces.
// The support function of the stock interval supplies the slope-dependent inset.
function convexSection(model:Sculpture,r:RibPlane,path:Point2D[],gap:number) {
  let result = path
  for (const p of model.panels) {
    const n = p.normal
    const limit = dot(n,p.vertices[0].position)-gap-Math.abs(n[r.axis])*r.thickness/2-n[r.axis]*r.station
    const dist = (v:Point2D) => n[r.u]*v.x+n[r.v]*v.y-limit
    const next:Point2D[] = []
    for (let i=0;i<result.length;i++) {
      const a = result[i], b = result[(i+1)%result.length]
      const x = dist(a), y = dist(b)
      if (x <= 0) next.push(a)
      if ((x <= 0) !== (y <= 0)) next.push({x:a.x+(b.x-a.x)*x/(x-y),y:a.y+(b.y-a.y)*x/(x-y)})
    }
    result = next
    if (result.length < 3) throw new Error('Panel clearance or stock thickness consumes the section.')
  }
  return oneContour(clip([path],[result],'intersection'),'No usable inner contour.')
}

// For a concave shell, project each local wall prism intersecting the rib slab.
export function footprint(points:Point[],r:RibPlane) {
  const n = points.length/2, half = r.thickness/2
  const projected:Point2D[] = []
  const add = (p:Point) => projected.push({x:p[r.u],y:p[r.v]})
  points.forEach((a,i) => {
    if (Math.abs(a[r.axis]-r.station) <= half) add(a)
    for (const j of [(i+1)%n+(i>=n?n:0),(i+n)%points.length]) {
      const b = points[j]
      for (const plane of [r.station-half,r.station+half]) {
        if ((a[r.axis]-plane)*(b[r.axis]-plane) >= 0) continue
        add(subtract(a,scale(subtract(a,b),(a[r.axis]-plane)/(a[r.axis]-b[r.axis]))))
      }
    }
  })
  projected.sort((a,b) => a.x-b.x || a.y-b.y)
  function chain(list:Point2D[]) {
    const side:Point2D[] = []
    for (const c of list) {
      while (side.length >= 2) {
        const a = side[side.length-2], b = side[side.length-1]
        if ((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x) > 1e-12) break
        side.pop()
      }
      side.push(c)
    }
    return side.slice(0,-1)
  }
  return [...chain(projected),...chain(projected.reverse())]
}

export function ribSection(model:Sculpture,r:RibPlane,gap:number,convex:boolean) {
  if (model.report?.boundaryEdges) throw new Error('Open mesh. Close the shell before generating ribs.')
  const {path,panels} = section(model,r)
  if (convex) return {panels,path:convexSection(model,r,path,gap)}
  const walls:Point2D[][] = []
  for (const p of model.panels) {
    const face = p.vertices.map(v => v.position)
    const wall = footprint([...face,...face.map(v => subtract(v,scale(p.normal,gap)))],r)
    if (wall.length >= 3 && signedArea(wall) > 1e-9) walls.push(wall)
  }
  const inner = oneContour(clip([path],walls,'difference'),'Ambiguous inner section. Adjust the plane or clearance.')
  return {panels,path:inner}
}
