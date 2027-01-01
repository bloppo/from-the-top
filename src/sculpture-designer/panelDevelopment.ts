import { cross, dot, scale, subtract } from './geometry'
import { validatePattern } from './patternValidation'
import type { FlatPanel, FlatVertex, Panel } from './types'

export function developPanel(panel: Panel): FlatPanel {
  // Place the longest edge horizontally. Keep source ordering and outward handedness.
  const vertices = panel.vertices
  const n = vertices.length
  const vectors = vertices.map((v,i) => subtract(vertices[(i+1)%n].position,v.position))
  const lengths = vectors.map(v => Math.hypot(...v))
  const longest = Math.max(...lengths)
  const start = lengths.findIndex(value => value >= longest*(1-1e-12))
  if (!Number.isFinite(longest) || longest <= 0 || start < 0) throw new Error('Invalid panel ' + panel.id)
  const origin = vertices[start].position
  const xAxis = scale(vectors[start],1/lengths[start])
  const yAxis = cross(panel.normal,xAxis)
  const points: FlatVertex[] = vertices.map(({id,position}) => {
    const delta = subtract(position,origin)
    if (Math.abs(dot(delta,panel.normal)) > longest*1e-9) throw new Error('Non-planar panel ' + panel.id)
    return {id,x:dot(delta,xAxis),y:dot(delta,yAxis),angle:0}
  })
  const minX = Math.min(...points.map(p => p.x))
  const minY = Math.min(...points.map(p => p.y))
  for (const p of points) {
    p.x -= minX
    p.y -= minY
  }
  let twiceArea = 0
  const edges = points.map((a,i) => {
    const prev = points[(i+n-1)%n], b = points[(i+1)%n]
    const x = b.x-a.x, y = b.y-a.y, u = prev.x-a.x, v = prev.y-a.y
    a.angle = Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI
    twiceArea += a.x*b.y - b.x*a.y
    const {edge} = panel.boundary[i]
    return {id:edge.id,start:a,end:b,length:Math.hypot(x,y),neighbor:edge.panels.find(p => p !== panel)?.id}
  })
  const flat = { id:panel.id, vertices:points, edges, area:twiceArea/2,
    perimeter:edges.reduce((total,edge) => total+edge.length,0),
    width:Math.max(...points.map(p => p.x)), height:Math.max(...points.map(p => p.y)) }
  validatePattern(panel,flat)
  return flat
}
