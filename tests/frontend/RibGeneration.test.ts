import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const ribs = {...defaultRibs,enabled:true}
const tabs = {...defaultTabs,ribs}

it('keeps legacy designs off and supports independent stock',() => {
  const model = solid('Cube',100)
  expect(generateRibs(model,defaultTabs).items).toEqual([])
  const frame = generateRibs(model,{...tabs,ribs:{...ribs,inherit:false,thickness:3,style:'Interlocking',automaticSlots:false}})
  expect(frame.items[0].slots[0].width).toBeCloseTo(3.2)
})
it.each(['Flat','Spherical'] as const)('handles %s tessellation',projection => {
  const model = solid('Icosahedron',100,{frequency:2,projection,preserveDiameter:true})
  const data = generateRibs(model,tabs)
  expect(data.error).toBeUndefined()
  expect(data.items.map(r => r.issues)).toEqual([[],[]])
})
