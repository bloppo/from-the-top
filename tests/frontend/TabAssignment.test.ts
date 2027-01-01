import { defaultTabs,tabOwner } from '../../src/sculpture-designer/tabAssignment'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { solid } from '../../src/sculpture-designer/solids'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'

const settings = {...defaultTabs.settings,enabled:true}
it('accepts only adjoining owners and supports removal',() => {
  const c = buildAssemblyGraph(solid('Cube',100)).connections[0]
  const [a,b] = c.edge.panels
  expect(tabOwner(c,defaultTabs)).toBeUndefined()
  const change = (owner:string|null) => tabOwner(c,{settings,overrides:{[c.edge.id]:{owner}}})
  expect(change('unrelated')).toBe(a.id)
  expect(change(b.id)).toBe(b.id)
  expect(change(null)).toBeUndefined()
})
it('skips every open boundary',() => {
  const model = importedSculpture({positions:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]]})
  for (const c of buildAssemblyGraph(model).connections) expect(tabOwner(c,{settings,overrides:{}})).toBeUndefined()
})
