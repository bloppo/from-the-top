import { binaryMask } from '../../src/sculpture-designer/binaryMask'
import { defaultSilhouette } from '../../src/sculpture-designer/silhouetteSettings'
import type { ImageSource } from '../../src/sculpture-designer/imageLoader'

function image(rows:string[]):ImageSource {
  const width=rows[0].length,height=rows.length
  const pixels=new Uint8ClampedArray(rows.join('').split('').flatMap(v =>
    v==='#' ? [0,0,0,255] : [255,255,255,v==='.' ? 0 : 255]))
  return {width,height,widthPixels:width,heightPixels:height,pixels,filename:'shape.png',format:'PNG'}
}

it('distinguishes alpha, dark pixels and inversion',() => {
  const src=image(['#X.'])
  const s={...defaultSilhouette,removeSpecks:false,allRegions:true}
  expect([...binaryMask(src,s).bits]).toEqual([1,1,0])
  expect([...binaryMask(src,{...s,channel:'Brightness'}).bits]).toEqual([1,0,0])
  expect([...binaryMask(src,{...s,invert:true}).bits]).toEqual([0,0,1])
  expect(binaryMask(image(['#X']),s).alpha).toBe(false)
  expect(binaryMask(image(['#X']),{...s,threshold:0}).selected).toBe(0)
})
it('retains the largest region by default, removes specks and fills enclosed pixels optionally',() => {
  const src=image(['###..#','##..##','......','.....#'])
  expect(binaryMask(src,defaultSilhouette).selected).toBe(5)
  expect(binaryMask(src,{...defaultSilhouette,allRegions:true}).selected).toBe(8)
  expect(binaryMask(src,{...defaultSilhouette,allRegions:true,removeSpecks:false}).selected).toBe(9)
  expect(binaryMask(image(['###','#.#','###']),{...defaultSilhouette,preserveOpenings:false}).selected).toBe(9)
})
