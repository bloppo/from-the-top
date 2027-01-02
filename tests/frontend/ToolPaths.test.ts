import { nest } from '../../src/sculpture-designer/sheetNesting'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { toolPaths } from '../../src/sculpture-designer/toolPaths'
import { defaultLaser } from '../../src/sculpture-designer/laserSettings'
import type { CuttingPattern } from '../../src/sculpture-designer/types'

const outline = [{x:0,y:0},{x:40,y:0},{x:40,y:20},{x:0,y:20}]
const cut:CuttingPattern = {outline,width:40,height:20,code:'A01',panel:{id:'P01',area:800},quantity:1,annotations:[],
  holes:[[{x:3,y:3},{x:6,y:3},{x:6,y:5},{x:3,y:5}]],
  folds:[{start:{x:10,y:0},end:{x:10,y:20},direction:'Mountain'}]}

it('keeps scores at scale and orders openings before exterior cuts',() => {
  const [doc] = toolPaths({patterns:[cut]},{...defaultLaser,kerf:.2,compensate:true})
  expect(doc.width).toBeCloseTo(40.2)
  expect(doc.paths.map(p => p.layer)).toEqual(['SCORE_MOUNTAIN','CUT_INNER','CUT_OUTER'])
  expect(doc.paths[0].points[1].y-doc.paths[0].points[0].y).toBeCloseTo(20)
  expect(doc.paths[0].closed).toBe(false)
  expect(() => toolPaths({patterns:[cut]},{...defaultLaser,compensate:true})).toThrow(/positive/)
})
it('applies a quarter turn to the hole and score and blocks insufficient stock',() => {
  const sheet = {...defaultSheet,width:30,height:55,margin:5}
  const layout = nest([{cut,stock:'test'}],sheet)
  const [doc] = toolPaths({layout,sheet},{...defaultLaser,reference:true})
  expect(doc.paths[0].layer).toBe('REFERENCE')
  expect(doc.paths[1].points).toEqual([{x:25,y:15},{x:5,y:15}])
  expect(doc.paths[2].points[0]).toEqual({x:22,y:8})
  expect(() => toolPaths({layout:{...layout,unplaced:['P02']},sheet},defaultLaser)).toThrow(/unplaced/)
  const small = {...sheet,margin:0}
  const tight = nest([{cut,stock:'test'}],small)
  expect(() => toolPaths({layout:tight,sheet:small},{...defaultLaser,compensate:true,kerf:.2})).toThrow(/margin/)
})
it('blocks compensated cuts which consume the gap',() => {
  const sheet = {...defaultSheet,gap:.2}
  const second = {...cut,panel:{...cut.panel,id:'P02'}}
  const layout = nest([cut,second].map(cut => ({cut,stock:'test'})),sheet)
  expect(() => toolPaths({layout,sheet},{...defaultLaser,compensate:true,kerf:.2})).toThrow(/gap/)
})
