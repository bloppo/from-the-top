import { diameter, dot, edgeLength, subtract, surfaceArea, volume } from './geometry'
import type { Sculpture, SolidName, TessellationSettings } from './types'

export function validateDisplay(display: unknown) {
  if (!display || typeof display !== 'object') return false
  const { edges, surfaces, labels, separation } = display as Record<string, unknown>
  return [edges, surfaces, labels].every(flag => typeof flag === 'boolean') &&
    typeof separation === 'number' && Number.isInteger(separation) && separation >= 0 && separation <= 100
}

export function validateSubdivision(base: Sculpture, mesh: Sculpture, settings: TessellationSettings) {
  const expected = base.panels.reduce((sum,p) => sum + (p.vertices.length === 3 ? 1 : p.vertices.length), 0)
    * settings.frequency ** 2
  const { vertices, edges, panels } = mesh
  if (panels.length !== expected || vertices.length - edges.length + panels.length !== 2 ||
      edges.some(e => e.panels.length !== 2) || panels.some(p => p.vertices.length !== 3 || !p.basePanelId)) {
    throw new Error('Incomplete subdivision')
  }
  const near = (value: number, reference: number) => Math.abs(value/reference - 1) < 1e-8
  if (settings.projection === 'Flat') {
    if (!near(surfaceArea(mesh), surfaceArea(base)) || !near(volume(mesh), volume(base))) {
      throw new Error('Flat subdivision changed the solid')
    }
  } else {
    const radius = diameter(base)/2
    if (vertices.some(v => !near(Math.hypot(...v.position), radius))) throw new Error('Invalid projected radius')
  }
}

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
