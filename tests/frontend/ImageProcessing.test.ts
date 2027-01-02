import { luminance,smooth } from '../../src/sculpture-designer/imageProcessing'

it('weights RGB and respects transparent pixels even when inverted',() => {
  const rgba = new Uint8ClampedArray([255,0,0,255,0,0,0,0,255,255,255,255])
  expect([...luminance(rgba,false)]).toEqual([.2126,0,1])
  expect([...luminance(rgba,true)]).toEqual([.7874,0,0])
})
it('smooths without wrapping rows or changing the source',() => {
  const values = new Float64Array([1,0,0,0])
  expect([...smooth(values,2,2,1)]).toEqual([.75,.125,.125,0])
  expect(values[0]).toBe(1)
})
