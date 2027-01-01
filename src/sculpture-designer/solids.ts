import { cross, dot, scale, subtract } from './geometry'
import { icosahedron, icosahedronFaces } from './icosahedron'
import { buildSculpture } from './topology'
import type { Point, SolidName } from './types'
import { validateSolid } from './validation'
import { initialSettings, tessellate } from './tessellation'

// Dual construction: each icosahedron face normal is a dodecahedron vertex.
// Sort incident faces around each radial axis to obtain an ordered pentagon.
function dual() {
  const source = icosahedron(1)
  const points = source.panels.map(p => p.normal)
  const faces = source.vertices.map(({ position }, i) => {
    const indices = icosahedronFaces.flatMap((face, j) => face.includes(i) ? [j] : [])
    const tangent = cross(position, points[indices[0]])
    const across = cross(position, tangent)
    const angle = (j: number) => Math.atan2(dot(points[j], across), dot(points[j], tangent))
    return indices.sort((a,b) => angle(a) - angle(b))
  })
  return { points, faces }
}

function coordinates(name: Exclude<SolidName, 'Icosahedron'>): { points: Point[], faces: number[][] } {
  switch (name) {
    case 'Tetrahedron': return {
      points: [[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]],
      faces: [[0,1,2],[0,3,1],[0,2,3],[1,3,2]],
    }
    case 'Cube': return {
      points: [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
      faces: [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],
    }
    case 'Octahedron': return {
      points: [[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]],
      faces: [[0,1,4],[1,2,4],[2,3,4],[3,0,4],[1,0,5],[2,1,5],[3,2,5],[0,3,5]],
    }
    case 'Dodecahedron': return dual()
  }
}

function polygonSolid(name: Exclude<SolidName, 'Icosahedron'>, length: number) {
  const { points, faces } = coordinates(name)
  const [a,b] = faces[0]
  const factor = length / Math.hypot(...subtract(points[a], points[b]))
  const ordered = faces.map(face => {
    const [u,v,w] = face.map(i => points[i])
    return dot(cross(subtract(v,u), subtract(w,u)), u) < 0 ? [...face].reverse() : face
  })
  return buildSculpture(points.map(p => scale(p, factor)), ordered)
}

export function solid(name: SolidName, length: number, settings = initialSettings) {
  if (!Number.isFinite(length) || length <= 0) throw new RangeError('Expected a positive edge length')
  const model = name === 'Icosahedron' ? icosahedron(length) : polygonSolid(name, length)
  validateSolid(model, name, length)
  return tessellate(model, settings)
}
