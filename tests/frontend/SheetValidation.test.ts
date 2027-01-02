import { nest } from '../../src/sculpture-designer/sheetNesting'
import { checkLayout } from '../../src/sculpture-designer/sheetValidation'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

it('rejects missing, overlapping and out-of-bounds placements',() => {
  const result = nest(parts,defaultSheet)
  const items = result.sheets[0].items
  const last = items.pop()!
  expect(() => checkLayout(result,parts,defaultSheet)).toThrow(/Missing/)
  items.push({...items[0],cut:last.cut})
  expect(() => checkLayout(result,parts,defaultSheet)).toThrow(/clearance/)
  items[items.length-1].x = -1
  expect(() => checkLayout(result,parts,defaultSheet)).toThrow(/Invalid/)
})
