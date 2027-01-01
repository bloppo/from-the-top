import type { Edge, Joint, MeshReport, Panel, Point, Sculpture } from './types'
import { cross, dihedral, dot, scale, subtract } from './geometry'

function id(prefix: string, index: number) {
  return prefix + String(index + 1).padStart(2, '0')
}

export function buildSculpture(points: Point[], faces: number[][], report?: MeshReport): Sculpture {
  const vertices = points.map((position, i) => ({ id: id('V', i), position }))
  const shared = new Map<string, Edge>()
  const panels = faces.map((face, i) => {
    if (face.length < 3 || new Set(face).size !== face.length) throw new Error('Invalid polygon boundary')
    const [a,b,c] = face.map(index => points[index])
    const raw = cross(subtract(b,a), subtract(c,a))
    if (!report && dot(raw, a) <= 0) throw new Error('Expected an outward-facing polygon')
    const panel: Panel = {
      id: id('P', i), vertices: face.map(index => vertices[index]),
      boundary: [], normal: scale(raw, 1 / Math.hypot(...raw)),
    }
    panel.boundary = panel.vertices.map((start, j) => {
      const end = panel.vertices[(j+1)%face.length]
      const key = [start.id,end.id].sort().join('-')
      let edge = shared.get(key)
      if (!edge) {
        edge = { id: id('E', shared.size), start, end, panels: [] }
        shared.set(key, edge)
      } else if (start === edge.start) throw new Error('Inconsistent panel winding')
      edge.panels.push(panel)
      return { edge, reversed: start !== edge.start }
    })
    return panel
  })
  const edges = [...shared.values()]
  const joints = edges.filter(e => !report || e.panels.length === 2).map<Joint>(edge => {
    if (edge.panels.length !== 2) throw new Error('Expected a closed surface')
    const intendedAngle = dihedral(edge)
    const fold = intendedAngle === 180 ? 'Flat' : intendedAngle < 180 ? 'Mountain' : 'Valley'
    return { edge, intendedAngle, fold }
  })
  return { vertices, panels, edges, joints, report }
}

export function adjacent(panel: Panel) {
  return panel.boundary.flatMap(({ edge }) => edge.panels.filter(other => other !== panel))
}
