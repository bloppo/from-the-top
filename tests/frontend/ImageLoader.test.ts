import { loadImage } from '../../src/sculpture-designer/imageLoader'

const image = (name:string,bytes:number[]) => ({
  name,size:bytes.length,slice:() => ({arrayBuffer:async () => Uint8Array.from(bytes).buffer})
}) as unknown as File

it('rejects empty and mislabeled inputs before decoding',async () => {
  await expect(loadImage(image('empty.png',[]))).rejects.toThrow(/nonempty/)
  await expect(loadImage(image('wrong.jpg',[1,2,3]))).rejects.toThrow(/matching extension/)
  await expect(loadImage(image('fake.png',[255,216,255]))).rejects.toThrow(/matching extension/)
})
it('reports failed decoding and releases oversized bitmaps',async () => {
  const old = globalThis.createImageBitmap
  const close = jest.fn()
  try {
    globalThis.createImageBitmap = jest.fn().mockRejectedValueOnce(Error()).mockResolvedValue({width:9000,height:9000,close})
    const file = image('sample.jpeg',[255,216,255])
    await expect(loadImage(file)).rejects.toThrow(/decode/)
    await expect(loadImage(file)).rejects.toThrow(/megapixels/)
    expect(close).toHaveBeenCalledTimes(1)
  } finally {globalThis.createImageBitmap=old}
})
