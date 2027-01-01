import { groupGussets } from '../../src/sculpture-designer/gussetPatterns'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const gussets = {...defaultGussets,enabled:true}
const tabs = {...defaultTabs,gussets}

it('keeps angles and stock gauges separate and reports nominal quantity',() => {
  const ico = generateGussets(solid('Icosahedron',100),tabs)
  const cube = generateGussets(solid('Cube',100),tabs)
  expect(ico.items[0].geometry.angle).toBeCloseTo(138.19)
  const grouped = groupGussets([...ico.items,...cube.items,{...cube.items[0],thickness:3}])
  expect(grouped.map(p => p.items.length)).toEqual([30,12,1])
})
