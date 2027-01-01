import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const ribs = {...defaultRibs,enabled:true}
const tabs = {...defaultTabs,ribs}

it('groups parallel copies and distinguishes a ring opening',() => {
  const model = solid('Cube',100)
  const result = generateRibs(model,{...tabs,ribs:{...ribs,horizontal:3,vertical:0}})
  expect(result.patterns).toHaveLength(1)
  expect(result.patterns[0].items).toHaveLength(3)
  const ring = generateRibs(model,{...tabs,ribs:{...ribs,style:'Ring',vertical:0}})
  expect(ring.items[0].area).toBeCloseTo(96**2-66**2)
})
