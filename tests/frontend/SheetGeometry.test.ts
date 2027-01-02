import { orient, collide } from '../../src/sculpture-designer/sheetGeometry'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

it('checks true polygon spacing and containment',() => {
  const tri = orient(stockParts(solid('Icosahedron',100),defaults.tabs,defaults.output,defaultSheet)[0],0)
  const square = orient(parts[0],0)
  expect(collide(square.at(0,0),tri.at(0,0),0)).toBe(true)
  expect(collide(square.at(0,0),square.at(103,0),3)).toBe(false)
  expect(collide(square.at(0,0),square.at(102,0),3)).toBe(true)
  const oblique = {...parts[0],cut:{...parts[0].cut,outline:[{x:0,y:0},{x:100,y:0},{x:0,y:100}]}}
  expect(collide(orient(oblique,0).at(0,0),orient(oblique,180).at(5,5),3)).toBe(false)
})
