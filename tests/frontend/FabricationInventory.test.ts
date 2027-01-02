import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

it('rejects invalid print settings before generating printable sheets',() => {
  expect(() => stockParts(solid('Cube',100),defaults.tabs,{...defaults.output,margin:99},defaultSheet)).toThrow(/print settings/)
})

it('counts each required component once',() => {
  expect(parts).toHaveLength(6)
  const tabs = {...defaults.tabs,gussets:{...defaultGussets,enabled:true}}
  const all = stockParts(solid('Icosahedron',100),tabs,defaults.output,defaultSheet)
  expect(all).toHaveLength(50)
  expect(all.every(p => p.cut.quantity===1)).toBe(true)
  const ribs = stockParts(solid('Cube',100),{...defaults.tabs,ribs:{...defaultRibs,enabled:true}},defaults.output,{...defaultSheet,stock:'Ribs'})
  expect(ribs.length).toBeGreaterThan(0)
  expect(ribs.every(p => p.cut.rib)).toBe(true)
})
