import { generateRelief } from '../../src/sculpture-designer/imageGeneration'
import { restore } from '../../src/sculpture-designer/persistence'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { toolPaths } from '../../src/sculpture-designer/toolPaths'
import { defaultLaser } from '../../src/sculpture-designer/laserSettings'
import { defaultImageSettings } from '../../src/sculpture-designer/imageSettings'
import type { ImageSource } from '../../src/sculpture-designer/imageLoader'

const source:ImageSource = {filename:'ramp.jpg',format:'JPEG',width:2,height:2,widthPixels:2,heightPixels:2,
  pixels:new Uint8ClampedArray([0,0,0,255,255,255,255,255,255,255,255,255,0,0,0,255])}

it('retains dimensions and metadata without saving pixels and supports DXF preparation',() => {
  const result = generateRelief({...source,widthPixels:4},{...defaultImageSettings,resolution:4,smoothing:0})
  expect(result.size).toEqual([200,100,35])
  expect(JSON.stringify(result.design)).not.toContain('"pixels"')
  const imported = restore(JSON.parse(JSON.stringify(result.design))).imported!
  expect(imported.generation).toMatchObject({method:'Relief',settings:{resolution:4}})
  const model = importedSculpture(imported.mesh)
  const patterns = stockParts(model,defaults.tabs,defaults.output,defaultSheet).map(p => p.cut)
  expect(toolPaths({patterns},defaultLaser)).toHaveLength(model.panels.length)
})
it('rejects invalid dimensions and excessive sampling',() => {
  for (const change of [{width:0},{resolution:69},{smoothing:-1},{baseThickness:0},{depth:NaN}])
    expect(() => generateRelief(source,{...defaultImageSettings,...change})).toThrow()
})
