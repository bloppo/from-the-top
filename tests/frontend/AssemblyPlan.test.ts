import { solidNames } from '../../src/sculpture-designer/types'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it.each([...solidNames])('covers each panel and seam of %s exactly once',name => {
  const model = solid(name,100)
  const plan = assemblyPlan(buildAssemblyGraph(model),'P02')
  expect(plan.warnings).toEqual([])
  expect(plan.steps[0].id).toBe('P02')
  expect(plan.steps.filter(s => s.panel)).toHaveLength(model.panels.length)
  expect(new Set(plan.steps.flatMap(s => s.connection ? [s.connection.edge.id] : [])).size).toBe(model.edges.length)
  expect(plan.steps).toHaveLength(1+model.edges.length)
})
