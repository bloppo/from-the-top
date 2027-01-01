import type { Point, Panel, Edge, Sculpture } from './types'

export function bounds(points: Point[]) {
  const low: Point = [Infinity,Infinity,Infinity]
  const high: Point = [-Infinity,-Infinity,-Infinity]
  for (const p of points) for (let i=0; i<3; i++) {
    low[i] = Math.min(low[i],p[i])
    high[i] = Math.max(high[i],p[i])
  }
  const size = subtract(high,low)
  const center = subtract(high,scale(size,0.5))
  return { center, size, longest: Math.max(...size) }
}

export function diameter(model: Sculpture) {
  return 2 * model.vertices.reduce((radius, v) => Math.max(radius, Math.hypot(...v.position)), 0)
}

// Sum signed pyramids from the origin to each planar face.
export function volume(model: Sculpture) {
  return model.panels.reduce((sum, p) => sum + area(p) * dot(p.normal, p.vertices[0].position) / 3, 0)
}

export function subtract(a: Point, b: Point): Point {
  return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]
}

export function scale([x,y,z]: Point, factor: number): Point {
  return [x * factor, y * factor, z * factor]
}

export function dot(a: Point, b: Point) {
  return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
}

export function cross([x,y,z]: Point, [u,v,w]: Point): Point {
  return [y*w-z*v, z*u-x*w, x*v-y*u]
}

export function edgeLength(edge: Edge) {
  return Math.hypot(...subtract(edge.start.position, edge.end.position))
}

function angle(a: Point, b: Point) {
  return Math.atan2(Math.hypot(...cross(a,b)), dot(a,b)) * 180 / Math.PI
}

export function interiorAngles({ vertices }: Panel) {
  const n = vertices.length
  return vertices.map(({ position }, i) => angle(
    subtract(vertices[(i+n-1)%n].position, position),
    subtract(vertices[(i+1)%n].position, position)))
}

export function area({ vertices, normal }: Panel) {
  // A local origin avoids cancellation for imported models far from (0,0,0).
  const origin = vertices[0].position
  return Math.abs(vertices.reduce((sum, v, i) =>
    sum + dot(normal, cross(subtract(v.position,origin),
      subtract(vertices[(i+1)%vertices.length].position,origin))), 0)) / 2
}

export function dihedral({ start, end, panels: [a,b] }: Edge) {
  const turn = angle(a.normal, b.normal)
  if (turn < 1e-8) return 180
  const direction = subtract(end.position, start.position)
  return dot(cross(a.normal,b.normal), direction) < 0 ? 180 + turn : 180 - turn
}

export function surfaceArea(model: Sculpture) {
  return model.panels.reduce((sum, panel) => sum + area(panel), 0)
}
