import { planWarnings } from '../../src/sculpture-designer/assemblyPlanValidation'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it('identifies missing joints, unscheduled supports and reversed dependencies',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph({...model,joints:model.joints.slice(1)})
  const {steps,warnings} = assemblyPlan(graph,'P01')
  expect(warnings.join()).toContain('Missing joint')
  const issues = planWarnings(graph,[...steps].reverse(),['missing']).join()
  expect(issues).toContain('requires')
  expect(issues).toContain('Unresolved support')
})
