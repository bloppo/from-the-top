import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { bounds, cross, dot, subtract } from './geometry'
import { inspectMesh, validTopology, workingLimit } from './meshValidation'
import type { MeshGeometry, MeshMeasurements, Point, Reduction, SimplificationSettings } from './types'

function measure(mesh: MeshGeometry, closed: boolean): MeshMeasurements {
  const { positions, triangles } = mesh
  let area = 0, signed = 0, shortest = Infinity, longest = 0
  const origin = positions[0]
  const boundary = new Set<number>()
  for (const face of triangles) {
    const [a,b,c] = face.map(i => positions[i])
    const normal = cross(subtract(b,a),subtract(c,a))
    area += Math.hypot(...normal)/2
    signed += dot(subtract(a,origin),normal)/6
    for (let j=0; j<3; j++) {
      const u = face[j], v = face[(j+1)%3]
      const key = Math.min(u,v)*positions.length + Math.max(u,v)
      if (!boundary.delete(key)) boundary.add(key)
      const length = Math.hypot(...subtract(positions[u],positions[v]))
      shortest = Math.min(shortest,length)
      longest = Math.max(longest,length)
    }
  }
  return { panels:triangles.length, vertices:positions.length, area, volume:closed ? signed : null,
    shortest, longest, boundaries:boundary.size }
}

// Compare component counts and Euler characteristics. Track locked edges by source index.
function topology(mesh: MeshGeometry, original?: number[]) {
  const parent = mesh.positions.map((_,i) => i)
  const border = new Set<number>()
  function root(i: number) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (const t of mesh.triangles) for (let j=0; j<3; j++) {
    const u = t[j], v = t[(j+1)%3]
    parent[root(u)] = root(v)
    const a = original?.[u] ?? u, b = original?.[v] ?? v
    const key = Math.min(a,b)*300001 + Math.max(a,b)
    if (!border.delete(key)) border.add(key)
  }
  return { border, components:new Set(parent.map((_,i) => root(i))).size,
    euler:parent.length - (mesh.triangles.length + border.size)/2 }
}

export async function simplifyMesh(source: MeshGeometry, settings: SimplificationSettings): Promise<Reduction> {
  const { targetPanels, errorPercent, preserveBoundaries } = settings
  const originalPanels = source.triangles.length
  if (!Number.isInteger(targetPanels) || targetPanels < 1 || targetPanels >= originalPanels || targetPanels > workingLimit ||
      !Number.isFinite(errorPercent) || errorPercent < 0 || errorPercent > 100 || typeof preserveBoundaries !== 'boolean') {
    throw new Error('Choose a smaller positive target and a tolerance between 0 and 100%.')
  }
  if (!MeshoptSimplifier.supported) throw new Error('Mesh simplification requires WebAssembly.')
  const input = inspectMesh(source,true)
  if (!validTopology(input.report)) throw new Error('Repair the source geometry before simplifying.')
  const { positions, triangles } = input.mesh
  const { center, longest } = bounds(positions)
  const xyz = new Float32Array(positions.length*3)
  positions.forEach((p,i) => p.forEach((x,j) => { xyz[3*i+j] = (x-center[j])/longest }))
  await MeshoptSimplifier.ready
  const [indices, error] = MeshoptSimplifier.simplify(new Uint32Array(triangles.flat()),xyz,3,
    targetPanels*3,errorPercent/100,preserveBoundaries ? ['LockBorder'] : [])
  if (!indices.length || indices.length >= originalPanels*3) {
    throw new Error('No valid reduction. Try a higher tolerance or adjust boundary preservation.')
  }
  if (indices.length > workingLimit*3) {
    throw new Error('Reached ' + indices.length/3 + ' panels. Increase tolerance or adjust boundaries to reach 10,000 or fewer.')
  }
  if (!Number.isFinite(error) || error*100 > errorPercent+1e-5) throw new Error('Error tolerance exceeded.')
  const used = new Map<number,number>()
  const compact: MeshGeometry = {positions:[],triangles:[]}
  const original: number[] = []
  function index(i: number) {
    const prior = used.get(i)
    if (prior !== undefined) return prior
    const next = compact.positions.length
    original.push(i)
    compact.positions.push([...positions[i]] as Point)
    used.set(i,next)
    return next
  }
  for (let i=0; i<indices.length; i+=3) compact.triangles.push([index(indices[i]),index(indices[i+1]),index(indices[i+2])])
  const output = inspectMesh(compact)
  const before = topology(input.mesh), after = topology(output.mesh,original)
  if (!validTopology(output.report) || input.report.volumeAvailable !== output.report.volumeAvailable ||
      before.components !== after.components || before.euler !== after.euler ||
      (preserveBoundaries && (before.border.size !== after.border.size || [...before.border].some(k => !after.border.has(k))))) {
    throw new Error('This reduction changed the topology. Try a higher panel count or lower tolerance.')
  }
  return { mesh:output.mesh, metadata:{originalPanels,resultPanels:output.mesh.triangles.length,
    settings:{...settings},estimatedPercent:error*100},
    before:measure(input.mesh,input.report.volumeAvailable), after:measure(output.mesh,output.report.volumeAvailable) }
}
