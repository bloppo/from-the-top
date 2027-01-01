import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { validateOutline } from '../../src/sculpture-designer/exportValidation'
import { preparePanels } from '../../src/sculpture-designer/fabricationPatterns'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it('blocks invalid tabs, missing outlines and mismatched material areas',() => {
  const model = solid('Cube',5)
  const graph = buildAssemblyGraph(model)
  const [bad] = preparePanels(model,graph,{settings:{...defaults.tabs.settings,enabled:true},overrides:{}})
  expect(() => validateOutline(bad)).toThrow(/invalid tabs/)
  const [panel] = preparePanels(model,graph,defaults.tabs)
  expect(() => validateOutline({...panel,vertices:[]})).toThrow()
  expect(() => validateOutline({...panel,area:999})).toThrow()
})

it('blocks a compensated outline missing its hinge',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const [p] = preparePanels(model,graph,{...defaults.tabs,settings:{...defaults.tabs.settings,enabled:true},
    material:{...defaultMaterial,enabled:true}})
  delete p.fabrication!.tabs[0]!.geometry!.fold
  expect(() => validateOutline(p)).toThrow(/compensated fold/)
})
