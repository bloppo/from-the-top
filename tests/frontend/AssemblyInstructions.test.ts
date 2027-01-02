import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it('uses real tab assignments, removed tabs and fold angles',() => {
  const graph = buildAssemblyGraph(solid('Icosahedron',100))
  const edge = graph.connections[0].edge
  const owner = edge.panels[1].id
  const lines = (id:string|null) => assemblyPlan(graph,'P01',{settings:{...defaultTabs.settings,enabled:true},
    overrides:{[edge.id]:{owner:id}}}).steps.find(s => s.connection?.edge===edge)!.instructions.join(' ')
  expect(lines(owner)).toContain('tab on '+owner)
  expect(lines(null)).toContain('No glue tab')
  expect(lines(owner)).toMatch(/41.81°.*138.19°/)
  const invalid = assemblyPlan(graph,'P01',{settings:{...defaultTabs.settings,enabled:true,clearance:80},overrides:{}})
  expect(invalid.warnings.join()).toContain('Check the tab')
  expect(invalid.steps.flatMap(s => s.instructions).join()).not.toContain('Apply adhesive')
})
