import { nest } from '../../src/sculpture-designer/sheetNesting'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

it('uses exact margins, spacing and compatible stock across multiple sheets',() => {
  const s = {...defaultSheet,width:223,height:223}
  const result = nest(parts,s)
  expect(result.sheets.map(p => p.items.length)).toEqual([4,2])
  expect(nest(parts,s)).toEqual(result)
  expect(nest([{...parts[0],stock:'other'},...parts.slice(1)],defaultSheet).sheets).toHaveLength(2)
  expect(nest(parts,{...s,width:119}).unplaced).toHaveLength(6)
})
it('respects grain when only a quarter turn fits',() => {
  const s = {...defaultSheet,width:109,height:121}
  const triangles = stockParts(solid('Icosahedron',100),defaults.tabs,defaults.output,s)
  expect(nest(triangles,s).unplaced).toHaveLength(0)
  expect(nest(triangles,{...s,grainLocked:true}).unplaced).toHaveLength(20)
})
