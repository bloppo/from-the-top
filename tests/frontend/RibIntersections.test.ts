import { intersections } from '../../src/sculpture-designer/ribIntersections'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const ribs = {...defaultRibs,enabled:true}
const tabs = {...defaultTabs,ribs}

it('finds the common stock and verifies that opposite cuts clear it',() => {
  const model = solid('Cube',100)
  const [a,b] = generateRibs(model,{...tabs,ribs:{...ribs,automaticSlots:false}}).items
  expect(intersections(a,b)).toHaveLength(1)
  expect(a.issues[0]).toMatch(/Unresolved/)
  const [c,d] = generateRibs(model,tabs).items
  expect(intersections(c,d)).toEqual([])
})
