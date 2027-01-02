import { generateSilhouette } from '../../src/sculpture-designer/silhouetteGeneration'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { volume } from '../../src/sculpture-designer/geometry'
import { restore } from '../../src/sculpture-designer/persistence'
import { defaultSilhouette } from '../../src/sculpture-designer/silhouetteSettings'
import type { ImageSource } from '../../src/sculpture-designer/imageLoader'

function image(rows:string[]):ImageSource {
  const width=rows[0].length,height=rows.length
  const pixels=new Uint8ClampedArray(rows.join('').split('').flatMap(v =>
    v==='#' ? [0,0,0,255] : [255,255,255,v==='.' ? 0 : 255]))
  return {width,height,widthPixels:width,heightPixels:height,pixels,filename:'shape.png',format:'PNG'}
}

const exact={...defaultSilhouette,width:50,depth:10,smoothing:0,tolerance:0}
it('preserves the selected aspect ratio even when smoothing small inputs',() => {
  expect(generateSilhouette(image(['####','####']),defaultSilhouette).size).toEqual([200,100,30])
})
it('fits the selected outline, keeps a hole and omits source samples from storage',() => {
  const src=image(['.......','.#####.','.#...#.','.#####.','.......'])
  const result=generateSilhouette(src,exact)
  expect(result.size).toEqual([50,30,10])
  expect(volume(importedSculpture(result.design.mesh))).toBeCloseTo(12000)
  const json=JSON.stringify(result.design)
  expect(json).not.toMatch(/"pixels"|"bits"|"regions"/)
  expect(restore(JSON.parse(json)).imported?.generation?.method).toBe('Silhouette')
})
it('supports separate solids and a concave profile',() => {
  const result=generateSilhouette(image(['#...#','#...#','##...']),{...exact,allRegions:true})
  expect(result.regions).toHaveLength(2)
  expect(buildAssemblyGraph(importedSculpture(result.design.mesh)).groups).toHaveLength(2)
  expect(result.report.boundaryEdges).toBe(0)
})
it('preserves nested islands inside an opening',() => {
  const result=generateSilhouette(image(['#####','#...#','#.#.#','#...#','#####']),{...exact,allRegions:true,removeSpecks:false})
  expect(result.regions).toHaveLength(2)
  expect(volume(importedSculpture(result.design.mesh))).toBeCloseTo(17000)
})
