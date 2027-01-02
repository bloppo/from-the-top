import { heightMap } from '../../src/sculpture-designer/heightMap'
import { defaultImageSettings } from '../../src/sculpture-designer/imageSettings'
import type { ImageSource } from '../../src/sculpture-designer/imageLoader'

const source:ImageSource = {filename:'ramp.jpg',format:'JPEG',width:2,height:2,widthPixels:2,heightPixels:2,
  pixels:new Uint8ClampedArray([0,0,0,255,255,255,255,255,255,255,255,255,0,0,0,255])}

it('maps brightness to millimeters and preserves orientation',() => {
  const s = {...defaultImageSettings,resolution:2,smoothing:0}
  expect([...heightMap(source,s).values]).toEqual([0,30,30,0])
  expect([...heightMap(source,{...s,invert:true}).values]).toEqual([30,0,0,30])
  const grid = heightMap({...source,widthPixels:4},defaultImageSettings)
  expect([grid.columns,grid.rows]).toEqual([32,16])
})
it('rejects partial pixel buffers',() => {
  expect(() => heightMap({...source,height:5},defaultImageSettings)).toThrow(/pixel/)
})
