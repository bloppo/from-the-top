import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it('starts at the requested island and reports open boundaries',() => {
  const model = importedSculpture({positions:[[0,0,0],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],triangles:[[0,1,2],[0,3,4]]})
  const plan = assemblyPlan(buildAssemblyGraph(model),model.panels[1].id)
  expect(plan.steps.map(s => s.id)).toEqual(model.panels.map(p => p.id).reverse())
  expect(plan.warnings).toHaveLength(6)
})
it('closes all extra seams without adding duplicate panels',() => {
  const {steps} = assemblyPlan(buildAssemblyGraph(solid('Icosahedron',100)),'P01')
  expect(steps.filter(s => !s.panel)).toHaveLength(11)
})
