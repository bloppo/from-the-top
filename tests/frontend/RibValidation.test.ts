import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { validateRibs } from '../../src/sculpture-designer/exportValidation'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const ribs = {...defaultRibs,enabled:true}
const tabs = {...defaultTabs,ribs}

it('prevents export of an unresolved triple intersection and parallel overlap',() => {
  const cube = solid('Cube',100)
  const triple = generateRibs(cube,{...tabs,ribs:{...ribs,transverse:1}})
  expect(() => validateRibs(triple.items)).toThrow(/Overlapping/)
  const parallel = generateRibs(cube,{...tabs,ribs:{...ribs,horizontal:2,overrides:{RH01:5,RH02:5}}})
  expect(() => validateRibs(parallel.items)).toThrow(/Parallel/)
})
it('flags gusset stock and out-of-bounds sections',() => {
  const cube = solid('Cube',100)
  const data = generateRibs(cube,{...tabs,gussets:{...defaultGussets,enabled:true}})
  expect(() => validateRibs(data.items)).toThrow(/gusset/)
  const outside = generateRibs(cube,{...tabs,ribs:{...ribs,overrides:{RH01:1000}}})
  expect(outside.items[0].issues.length).toBeGreaterThan(0)
})
