import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { validateAssembly } from '../../src/sculpture-designer/assemblyValidation'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { solid } from '../../src/sculpture-designer/solids'

it('separates panels touching only at a vertex and leaves open edges unfolded',() => {
  const graph = buildAssemblyGraph(importedSculpture({
    positions:[[0,0,0],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],triangles:[[0,1,2],[0,3,4]]
  }))
  expect(validateAssembly(graph)).toEqual({connectionCount:0,boundaryCount:6,missingCount:0,groupCount:2})
  expect(graph.connections.every(c => !c.instruction)).toBe(true)
})

it('reports missing shared joints separately from open boundaries',() => {
  const model = solid('Cube',30)
  const graph = buildAssemblyGraph({...model,joints:model.joints.slice(1)})
  expect(validateAssembly(graph)).toEqual({connectionCount:11,boundaryCount:0,missingCount:1,groupCount:1})
})

it('preserves signed valley folds',() => {
  const graph = buildAssemblyGraph(importedSculpture({
    positions:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],triangles:[[0,1,2],[1,0,3]]
  }))
  expect(graph.connections.find(c => c.instruction)?.instruction).toEqual({
    direction:'Valley',foldDegrees:-90,interiorDegrees:270
  })
})
