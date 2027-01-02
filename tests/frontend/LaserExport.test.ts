/** @jest-environment node */
import { laserArchive } from '../../src/sculpture-designer/laserExport'
import { unzipSync, strFromU8 } from 'fflate'
import { toolPaths } from '../../src/sculpture-designer/toolPaths'
import { defaultLaser } from '../../src/sculpture-designer/laserSettings'
import type { CuttingPattern } from '../../src/sculpture-designer/types'

const outline = [{x:0,y:0},{x:40,y:0},{x:40,y:20},{x:0,y:20}]
const cut:CuttingPattern = {outline,width:40,height:20,code:'A01',panel:{id:'P01',area:800},quantity:1,annotations:[],
  holes:[[{x:3,y:3},{x:6,y:3},{x:6,y:5},{x:3,y:5}]],
  folds:[{start:{x:10,y:0},end:{x:10,y:20},direction:'Mountain'}]}

it('keeps separate drawings and their required quantities',() => {
  const docs = toolPaths({patterns:[cut,{...cut,quantity:3}]},defaultLaser)
  const files = unzipSync(laserArchive(docs))
  expect(Object.keys(files)).toHaveLength(3)
  expect(strFromU8(files['inventory.csv'])).toContain('2-A01-P01-qty-3.dxf,3')
  expect(strFromU8(files['1-A01-P01.dxf'])).toContain('LWPOLYLINE')
})
