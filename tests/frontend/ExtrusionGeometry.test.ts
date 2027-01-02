import { extrusionGeometry } from '../../src/sculpture-designer/extrusionGeometry'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { volume } from '../../src/sculpture-designer/geometry'
import { verifiedMesh } from '../../src/sculpture-designer/meshValidation'

const rectangle=(x:number,y:number,w:number,h:number) => [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]
it.each([0,1,2])('builds a closed solid with %i openings',n => {
  const holes=Array.from({length:n},(_,i) => rectangle(1+i*4,1,2,3).reverse())
  const mesh=extrusionGeometry([{outer:rectangle(0,0,10,6),holes}],5)
  expect(verifiedMesh(mesh).report.volumeAvailable).toBe(true)
  expect(volume(importedSculpture(mesh))).toBeCloseTo((60-6*n)*5)
})
