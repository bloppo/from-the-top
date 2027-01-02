export type ImageSource = {
  filename:string,format:'PNG'|'JPEG'|'WEBP',widthPixels:number,heightPixels:number,
  width:number,height:number,pixels:Uint8ClampedArray
}

export async function loadImage(file:File):Promise<ImageSource> {
  if (!file.size || file.size>25*1024*1024 || file.name.length>255 || /[\\/]|\p{Cc}/u.test(file.name))
    throw new Error('Choose a nonempty local image up to 25 MB with a valid filename.')
  const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer())
  const header = String.fromCharCode(...bytes)
  const format = header.startsWith('\x89PNG\r\n\x1a\n') && /\.png$/i.test(file.name) ? 'PNG' :
    header.startsWith('\xff\xd8\xff') && /\.jpe?g$/i.test(file.name) ? 'JPEG' :
    header.startsWith('RIFF') && header.slice(8)==='WEBP' && /\.webp$/i.test(file.name) ? 'WEBP' : undefined
  if (!format) throw new Error('Choose a PNG, JPEG or WebP image with the matching extension.')
  const bitmap = await createImageBitmap(file).catch(() => {throw new Error('Unable to decode this image.')})
  try {
    const {width:widthPixels,height:heightPixels} = bitmap
    if (!widthPixels || !heightPixels || widthPixels*heightPixels>40000000)
      throw new Error('Choose an image up to 40 megapixels.')
    const factor = Math.min(1,1024/Math.max(widthPixels,heightPixels))
    const canvas = document.createElement('canvas')
    const width = canvas.width = Math.max(1,Math.round(widthPixels*factor))
    const height = canvas.height = Math.max(1,Math.round(heightPixels*factor))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas image reading is unavailable.')
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap,0,0,width,height)
    return {filename:file.name,format,widthPixels,heightPixels,width,height,pixels:context.getImageData(0,0,width,height).data}
  } finally {bitmap.close()}
}
