import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it('orders the frame, panels and gussets after their prerequisites',() => {
  const model = solid('Cube',100)
  const tabs = {...defaultTabs,gussets:{...defaultGussets,enabled:true},ribs:{...defaultRibs,enabled:true}}
  const supports = generateGussets(model,tabs)
  const frame = generateRibs(model,tabs,supports)
  const {steps} = assemblyPlan(buildAssemblyGraph(model),'P03',tabs,frame,supports)
  expect(steps[0].rib).toBeDefined()
  expect(steps.filter(s => s.gusset)).toHaveLength(12)
  const seen = new Set<string>()
  for (const step of steps) {
    expect(step.requires.every(id => seen.has(id))).toBe(true)
    if (step.gusset) expect(step.gusset.edge.panels.every(p => seen.has(p.id))).toBe(true)
    seen.add(step.id)
  }
})
