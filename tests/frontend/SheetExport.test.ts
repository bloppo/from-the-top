import { nest } from '../../src/sculpture-designer/sheetNesting'
import { sheetSvg, sheetPatterns } from '../../src/sculpture-designer/sheetExport'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

it('stacks true-size stock sheets without scaling or dropping copies',() => {
  const s = {...defaultSheet,width:223,height:223}
  const patterns = sheetPatterns(nest(parts,s).sheets,s)
  const svg = new DOMParser().parseFromString(sheetSvg(patterns,defaults.output),'image/svg+xml')
  expect(svg.documentElement.getAttribute('height')).toBe('446mm')
  expect(svg.querySelectorAll('[data-layer="cut"]')).toHaveLength(6)
  expect(svg.querySelectorAll('[id^="sheet-"]')).toHaveLength(2)
})
