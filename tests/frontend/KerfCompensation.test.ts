import { compensateContour } from '../../src/sculpture-designer/kerfCompensation'
import { extents } from '../../src/sculpture-designer/toolPathValidation'

const square = [{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]
it('offsets either winding by half the measured width on each side',() => {
  for (const path of [square,[...square].reverse()]) {
    expect(compensateContour(path,0,false)).toBe(path)
    expect(extents(compensateContour(path,.2,false)).x).toBeCloseTo(-.1)
    expect(extents(compensateContour(path,.2,true)).width).toBeCloseTo(9.8)
  }
  expect(() => compensateContour(square,12,true)).toThrow(/collapsed/)
})
