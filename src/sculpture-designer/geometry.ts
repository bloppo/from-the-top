import type { Point, Panel, Edge } from './types'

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
  return Math.abs(vertices.reduce((sum, v, i) =>
    sum + dot(normal, cross(v.position, vertices[(i+1)%vertices.length].position)), 0)) / 2
}

export function dihedral({ panels: [a,b] }: Edge) {
  return 180 - angle(a.normal, b.normal)
}
