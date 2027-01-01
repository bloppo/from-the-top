import { preparePanels } from '../../src/sculpture-designer/fabricationPatterns'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { solid } from '../../src/sculpture-designer/solids'

const model = solid('Cube',100)
const graph = buildAssemblyGraph(model)
const settings = {...defaultTabs.settings,enabled:true}
const tabs = {settings,overrides:{}}
it('preserves nominal geometry, adjusting only the owner',() => {
  const nominal = preparePanels(model,graph,tabs)
  expect(preparePanels(model,graph,{...tabs,material:defaultMaterial})).toEqual(nominal)
  const adjusted = preparePanels(model,graph,{...tabs,material:{...defaultMaterial,enabled:true}})
  const bends = adjusted.flatMap(p => p.fabrication!.tabs.filter(t => t?.bend))
  expect(bends).toHaveLength(12)
  expect(new Set(bends.map(t => t!.edgeId)).size).toBe(12)
  expect(adjusted[0].vertices).toEqual(nominal[0].vertices)
  expect(adjusted[0].fabrication!.width).toBeLessThan(nominal[0].fabrication!.width)
})
it('clips the hinge to the tapered sides when it moves into the flange',() => {
  const [p] = preparePanels(model,graph,{...tabs,material:{...defaultMaterial,enabled:true,reference:'Inside'}})
  const t = p.fabrication!.tabs[0]!
  expect(t.bend!.shift).toBeGreaterThan(0)
  expect(t.geometry!.hinge).toBeCloseTo(96-2*t.bend!.shift*Math.tan(Math.PI/6))
})
it('flags intersecting inward fold strips with no end relief',() => {
  const [p] = preparePanels(model,graph,{...tabs,settings:{...settings,clearance:0},material:{...defaultMaterial,enabled:true}})
  expect(p.fabrication!.invalid).toBe(4)
})
