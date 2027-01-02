import { dxfDocument } from '../../src/sculpture-designer/dxfExport'
import { toolPaths } from '../../src/sculpture-designer/toolPaths'
import { defaultLaser } from '../../src/sculpture-designer/laserSettings'
import type { CuttingPattern } from '../../src/sculpture-designer/types'

const outline = [{x:0,y:0},{x:40,y:0},{x:40,y:20},{x:0,y:20}]
const cut:CuttingPattern = {outline,width:40,height:20,code:'A01',panel:{id:'P01',area:800},quantity:1,annotations:[],
  holes:[[{x:3,y:3},{x:6,y:3},{x:6,y:5},{x:3,y:5}]],
  folds:[{start:{x:10,y:0},end:{x:10,y:20},direction:'Mountain'}]}

it('writes millimeters, closed polyline flags and Y-up coordinates',() => {
  const [doc] = toolPaths({patterns:[cut]},defaultLaser)
  const content = dxfDocument(doc).replaceAll('\r','')
  expect(content).toContain('$INSUNITS\n70\n4')
  expect(content).toContain('90\n2\n70\n0\n10\n10.0000000\n20\n20.0000000')
  expect(content.match(/90\n4\n70\n1\n/g)).toHaveLength(2)
  expect(content).toMatch(/ENDSEC\n0\nEOF\n$/)
  const entities = content.split('ENTITIES')[1]
  expect(entities.indexOf('CUT_INNER')).toBeLessThan(entities.indexOf('CUT_OUTER'))
  expect(content).not.toMatch(/NaN|Infinity|undefined/)
})
