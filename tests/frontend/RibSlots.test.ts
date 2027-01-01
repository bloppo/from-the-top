import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const ribs = {...defaultRibs,enabled:true}
const tabs = {...defaultTabs,ribs}

it('uses stock plus clearance and removes the exact rectangular area',() => {
  const [a,b] = generateRibs(solid('Cube',100),tabs).items
  expect(a.slots[0]).toMatchObject({mate:'RV01',width:1.7,depth:48})
  expect(b.slots[0].mate).toBe(a.id)
  expect(a.area).toBeCloseTo(96*96-48*1.7)
})
it('pairs both sides of a ring and keeps its central opening',() => {
  const data = generateRibs(solid('Cube',100),{...tabs,ribs:{...ribs,style:'Ring'}})
  expect(data.items[0].paths).toHaveLength(2)
  expect(data.items[0].slots).toHaveLength(2)
  expect(data.items[0].issues).toEqual([])
})
