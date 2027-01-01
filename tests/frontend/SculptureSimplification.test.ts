/** @jest-environment node */
import { simplifyMesh } from '../../src/sculpture-designer/meshSimplification'
import { solid } from '../../src/sculpture-designer/solids'
import { inspectMesh } from '../../src/sculpture-designer/meshValidation'
import type { MeshGeometry, Point } from '../../src/sculpture-designer/types'

function grid(w: number,h: number): MeshGeometry {
  const positions: Point[] = [], triangles: Point[] = []
  for (let y=0;y<=h;y++) for (let x=0;x<=w;x++) positions.push([x,y,0])
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const i=y*(w+1)+x
    triangles.push([i,i+1,i+w+2],[i,i+w+2,i+w+1])
  }
  return {positions,triangles}
}
const settings = {targetPanels:100,errorPercent:5,preserveBoundaries:true}

it('reduces a closed solid, leaving its original indices and positions unchanged', async () => {
  const model = solid('Icosahedron',100,{frequency:4,projection:'Spherical',preserveDiameter:true})
  const mesh = {positions:model.vertices.map(v=>v.position),
    triangles:model.panels.map(p=>p.vertices.map(v=>model.vertices.indexOf(v)) as Point)}
  const before = JSON.stringify(mesh)
  const result = await simplifyMesh(mesh,settings)
  expect(result.after.panels).toBeLessThan(320)
  expect(result.metadata.estimatedPercent).toBeLessThanOrEqual(5)
  expect(result.after.volume).toBeGreaterThan(0)
  expect(result.after.boundaries).toBe(0)
  expect(JSON.stringify(mesh)).toBe(before)
})

it('retains locked boundaries and reports an unreachable target', async () => {
  const result = await simplifyMesh(grid(12,12),{...settings,targetPanels:4})
  expect(result.after.panels).toBeGreaterThan(4)
  expect(result.after.boundaries).toBe(48)
  expect(result.after.area).toBeCloseTo(144)
  expect(result.after.volume).toBeNull()
})

it('simplifies a concave V-shaped open surface',async () => {
  const mesh = grid(16,16)
  for (const p of mesh.positions) p[2]=Math.abs(p[0]-8)
  const {after,before} = await simplifyMesh(mesh,settings)
  expect(after.area).toBeCloseTo(before.area)
  expect(after.panels).toBeLessThan(before.panels)
})

it('rejects invalid targets and unchanged meshes',async () => {
  for (const targetPanels of [0,1.5,2,10001]) {
    await expect(simplifyMesh(grid(1,1),{...settings,targetPanels})).rejects.toThrow()
  }
  await expect(simplifyMesh(grid(1,1),{...settings,targetPanels:1})).rejects.toThrow(/No valid reduction/)
})

it('reduces a 100,000 triangle source without relaxing the working limit',async () => {
  const mesh = grid(250,200)
  expect(() => inspectMesh(mesh)).toThrow()
  const {after} = await simplifyMesh(mesh,{...settings,targetPanels:2000})
  expect(after.panels).toBeLessThanOrEqual(10000)
  expect(after.boundaries).toBe(900)
  expect(after.area).toBeCloseTo(50000)
},30000)
