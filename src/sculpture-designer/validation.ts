import { dot, edgeLength, subtract, volume } from './geometry'
import type { Sculpture, SolidName } from './types'

const counts = {
  Tetrahedron: [4,6,4,3],
  Cube: [8,12,6,4],
  Octahedron: [6,12,8,3],
  Dodecahedron: [20,30,12,5],
  Icosahedron: [12,30,20,3],
}

export function validateSolid(model: Sculpture, name: SolidName, length: number) {
  const [vertices, edges, panels, sides] = counts[name]
  const tolerance = length * 1e-8
  if (model.vertices.length !== vertices || model.edges.length !== edges ||
      model.panels.length !== panels || model.joints.length !== edges) throw new Error('Unexpected solid topology')
  for (const edge of model.edges) {
    if (edge.panels.length !== 2 || edge.panels[0] === edge.panels[1] ||
        Math.abs(edgeLength(edge) - length) > tolerance) throw new Error('Invalid shared edge')
  }
  for (const panel of model.panels) {
    const origin = panel.vertices[0].position
    if (panel.vertices.length !== sides || panel.boundary.length !== sides ||
        dot(panel.normal, origin) <= 0) throw new Error('Invalid panel orientation or size')
    panel.vertices.forEach((vertex,i) => {
      const { edge, reversed } = panel.boundary[i]
      if (Math.abs(dot(panel.normal, subtract(vertex.position, origin))) > tolerance ||
          !edge.panels.includes(panel) || vertex !== (reversed ? edge.end : edge.start) ||
          panel.vertices[(i+1)%sides] !== (reversed ? edge.start : edge.end)) throw new Error('Invalid panel boundary')
    })
  }
  if (!(volume(model) > 0)) throw new Error('Expected positive volume')
}
