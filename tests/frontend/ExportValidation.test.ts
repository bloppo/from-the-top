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
