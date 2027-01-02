import { luminance, smooth } from './imageProcessing'
import { reliefGrid } from './imageSettings'
import type { ImageSource } from './imageLoader'
import type { ImageGenerationSettings } from './types'

export function heightMap(source:ImageSource,s:ImageGenerationSettings) {
  const {width,height,pixels} = source
  if (!width || !height || pixels.length!==width*height*4) throw new Error('Invalid pixel data.')
  const {columns,rows} = reliefGrid(source.widthPixels,source.heightPixels,s.resolution)
  const gray = luminance(pixels,s.invert)
  const values = new Float64Array(columns*rows)
  // Average the covered pixels to suppress aliasing. Small inputs repeat samples.
  for (let y=0;y<rows;y++) for (let x=0;x<columns;x++) {
    const x0 = Math.floor(x*width/columns), y0 = Math.floor(y*height/rows)
    const x1 = Math.max(x0+1,Math.floor((x+1)*width/columns))
    const y1 = Math.max(y0+1,Math.floor((y+1)*height/rows))
    let sum = 0
    for (let j=y0;j<y1;j++) for (let i=x0;i<x1;i++) sum+=gray[j*width+i]
    values[y*columns+x] = sum*s.depth/((x1-x0)*(y1-y0))
  }
  return {columns,rows,values:smooth(values,columns,rows,s.smoothing)}
}
