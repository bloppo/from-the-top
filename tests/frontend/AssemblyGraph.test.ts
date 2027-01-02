/** @jest-environment node */
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { solidNames, type Point } from '../../src/sculpture-designer/types'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { simplifyMesh } from '../../src/sculpture-designer/meshSimplification'

it.each([...solidNames])('indexes every joint of the %s once',name => {
  const model = solid(name,100)
  const graph = buildAssemblyGraph(model)
  expect(graph.groups).toHaveLength(1)
  expect(graph.groups[0].panels).toHaveLength(model.panels.length)
  expect(graph.byEdge.size).toBe(model.edges.length)
  expect(graph.connections.every(c => c.kind === 'Mountain')).toBe(true)
  if (name === 'Icosahedron') expect(graph.byEdge.get('E01')?.instruction?.foldDegrees).toBeCloseTo(41.81)
})

it('finds coplanar subdivision edges',() => {
  const model = solid('Icosahedron',100,{frequency:2,projection:'Flat',preserveDiameter:true})
  expect(buildAssemblyGraph(model).connections.some(c => c.kind === 'Flat')).toBe(true)
})

it('rebuilds from an accepted spherical reduction',async () => {
  const model = solid('Icosahedron',100,{frequency:4,projection:'Spherical',preserveDiameter:true})
  const mesh = {positions:model.vertices.map(v => v.position),
    triangles:model.panels.map(p => p.vertices.map(v => model.vertices.indexOf(v)) as Point)}
  const result = await simplifyMesh(mesh,{targetPanels:100,errorPercent:5,preserveBoundaries:true})
  const graph = buildAssemblyGraph(importedSculpture(result.mesh))
  expect(graph.groups).toHaveLength(1)
  expect(graph.connections).toHaveLength(result.mesh.triangles.length*3/2)
})

it('traverses a 10000-panel grid without recursion',() => {
  const positions:Point[] = [], triangles:Point[] = []
  for (let y=0;y<=50;y++) for (let x=0;x<=100;x++) positions.push([x,y,0])
  for (let y=0;y<50;y++) for (let x=0;x<100;x++) {
    const i = y*101+x
    triangles.push([i,i+1,i+102],[i,i+102,i+101])
  }
  const graph = buildAssemblyGraph(importedSculpture({positions,triangles}))
  expect(assemblyPlan(graph,'P01').steps.filter(s => s.panel)).toHaveLength(10000)
  expect(graph.groups[0].panels).toHaveLength(10000)
  expect(graph.connections.filter(c => c.kind === 'Boundary')).toHaveLength(300)
})
