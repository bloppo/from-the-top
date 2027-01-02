import { toolPaths } from '../../src/sculpture-designer/toolPaths'
import { defaultLaser } from '../../src/sculpture-designer/laserSettings'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { nest } from '../../src/sculpture-designer/sheetNesting'
import { sheetSvg, sheetPatterns } from '../../src/sculpture-designer/sheetExport'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

it('exports compensated ring openings before the rib exteriors',() => {
  const tabs = {...defaults.tabs,ribs:{...defaultRibs,enabled:true,style:'Ring' as const,vertical:0}}
  const sheet = {...defaultSheet,stock:'Ribs'}
  const ribs = stockParts(solid('Cube',100),tabs,defaults.output,sheet)
  const layout = nest(ribs,sheet)
  const [doc] = toolPaths({layout,sheet},{...defaultLaser,compensate:true,kerf:.15,panelIds:true})
  expect(doc.paths.map(p => p.layer)).toEqual(['ENGRAVE','CUT_INNER','CUT_OUTER'])
})

it('rejects offsets that erase interlocking slots',() => {
  const tabs = {...defaults.tabs,ribs:{...defaultRibs,enabled:true,style:'Interlocking' as const}}
  const sheet = {...defaultSheet,stock:'Ribs'}
  const layout = nest(stockParts(solid('Cube',100),tabs,defaults.output,sheet),sheet)
  expect(() => toolPaths({layout,sheet},{...defaultLaser,compensate:true,kerf:2})).toThrow(/rib slot/)
})

it('stacks true-size stock sheets without scaling or dropping copies',() => {
  const s = {...defaultSheet,width:223,height:223}
  const patterns = sheetPatterns(nest(parts,s).sheets,s)
  const svg = new DOMParser().parseFromString(sheetSvg(patterns,defaults.output),'image/svg+xml')
  expect(svg.documentElement.getAttribute('height')).toBe('446mm')
  expect(svg.querySelectorAll('[data-layer="cut"]')).toHaveLength(6)
  expect(svg.querySelectorAll('[id^="sheet-"]')).toHaveLength(2)
})
