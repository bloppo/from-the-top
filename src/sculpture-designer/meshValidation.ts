import { bounds, cross, dot, subtract } from './geometry'
import type { MeshGeometry, MeshReport } from './types'

export const workingLimit = 10000
export const sourceLimit = 100000

export function inspectMesh({ positions, triangles }: MeshGeometry, source = false) {
  const limit = source ? sourceLimit : workingLimit
  if (!Array.isArray(positions) || !Array.isArray(triangles) || positions.length > limit*3 ||
      !triangles.length || triangles.length > limit) throw new Error('Expected 1 to ' + limit + ' triangles.')
  for (const p of positions) {
    if (!Array.isArray(p) || p.length !== 3 || !p.every(v => Number.isFinite(v) && Math.abs(v) <= 1e9)) {
      throw new Error('Invalid or out-of-range vertex coordinates.')
    }
  }
  const { longest } = bounds(positions)
  if (longest < 0.01 || longest > 1000000.001) throw new Error('Longest dimension must be 0.01 to 1,000,000 mm.')
  const report: MeshReport = { boundaryEdges:0, nonManifoldEdges:0, inconsistentEdges:0, degenerateFaces:0, volumeAvailable:false }
  const edges = new Map<string, { start: number, owners: number[] }>()
  const links = triangles.map(() => [] as number[])
  const seen = new Set<string>()
  triangles.forEach((face,i) => {
    if (!Array.isArray(face) || face.length !== 3 ||
        !face.every(x => Number.isInteger(x) && x >= 0 && x < positions.length)) throw new Error('Invalid triangle index.')
    const [a,b,c] = face.map(j => positions[j])
    if (Math.hypot(...cross(subtract(b,a),subtract(c,a))) <= longest ** 2 * 1e-14) {
      report.degenerateFaces++
      return
    }
    const key = [...face].sort((x,y) => x-y).join(',')
    if (seen.has(key)) throw new Error('Duplicate triangle detected.')
    seen.add(key)
    face.forEach((start,j) => {
      const end = face[(j+1)%3]
      const id = Math.min(start,end) + ':' + Math.max(start,end)
      const existing = edges.get(id)
      if (!existing) edges.set(id,{ start, owners:[i] })
      else {
        if (existing.start === start) report.inconsistentEdges++
        existing.owners.push(i)
      }
    })
  })
  for (const {owners} of edges.values()) {
    if (owners.length === 1) report.boundaryEdges++
    else if (owners.length > 2) report.nonManifoldEdges++
    else {
      links[owners[0]].push(owners[1])
      links[owners[1]].push(owners[0])
    }
  }
  const faces = triangles.slice()
  if (!report.degenerateFaces && !report.inconsistentEdges && !report.nonManifoldEdges && !report.boundaryEdges) {
    // Orient each closed component independently, relative to a local origin.
    const visited = new Set<number>()
    report.volumeAvailable = true
    for (let i=0; i<faces.length; i++) {
      if (visited.has(i)) continue
      const origin = positions[faces[i][0]]
      const component = [i]
      visited.add(i)
      let signed = 0
      for (const index of component) {
        const [a,b,c] = faces[index].map(k => subtract(positions[k], origin))
        signed += dot(a,cross(b,c))
        for (const other of links[index]) if (!visited.has(other)) {
          component.push(other)
          visited.add(other)
        }
      }
      if (!signed) report.volumeAvailable = false
      if (signed < 0) for (const j of component) {
        const [a,b,c] = faces[j]
        faces[j] = [a,c,b]
      }
    }
  }
  return { report, mesh: { positions, triangles: faces } }
}

export function validTopology(report: MeshReport) {
  return !report.nonManifoldEdges && !report.inconsistentEdges && !report.degenerateFaces
}

export function verifiedMesh(mesh: MeshGeometry) {
  const result = inspectMesh(mesh)
  if (!validTopology(result.report)) throw new Error('Invalid triangle geometry or edge orientation.')
  return result
}

