import { bounds, scale, subtract } from './geometry'
import { inspectMesh, verifiedMesh } from './meshValidation'
import { buildSculpture } from './topology'
import type { ImportSettings, MeshGeometry, Point } from './types'

export const units = { mm:1, cm:10, m:1000, in:25.4 }

export function normalizeMesh(raw: MeshGeometry, options: ImportSettings) {
  const positions: Point[] = []
  const keys = new Map<string,number>()
  const offset: Point = options.center ? bounds(raw.positions).center : [0,0,0]
  const factor = units[options.units] * options.scale
  const indices = raw.positions.map((p,i) => {
    const key = options.mergeVertices ? p.join(',') : String(i)
    const prior = keys.get(key)
    if (prior !== undefined) return prior
    keys.set(key,positions.length)
    positions.push(scale(subtract(p,offset),factor))
    return positions.length-1
  })
  const triangles = raw.triangles.map(([a,b,c]): Point => [indices[a],indices[b],indices[c]])
  return inspectMesh({positions,triangles}, true)
}

export function importedSculpture(source: MeshGeometry) {
  const {mesh,report} = verifiedMesh(source)
  return buildSculpture(mesh.positions,mesh.triangles,report)
}
