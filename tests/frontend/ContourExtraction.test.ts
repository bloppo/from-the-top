import { traceRegions } from '../../src/sculpture-designer/contourExtraction'
import { signedArea } from '../../src/sculpture-designer/ribOffsets'

it('traces the image boundary, with opposite winding for holes',() => {
  const bits=Uint8Array.from([1,1,1,1,0,1,1,1,1])
  const [region]=traceRegions({width:3,height:3,bits,selected:8,alpha:true})
  expect(signedArea(region.outer)).toBe(9)
  expect(signedArea(region.holes[0])).toBe(-1)
  expect(region.outer).toHaveLength(4)
})
it('reports an empty selection',() => {
  expect(() => traceRegions({width:1,height:1,bits:new Uint8Array(1),selected:0,alpha:false})).toThrow(/foreground/)
})
