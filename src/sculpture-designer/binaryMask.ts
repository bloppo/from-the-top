import type { ImageSource } from './imageLoader'
import type { SilhouetteSettings } from './types'
import { luminance } from './imageProcessing'

export type BinaryMask = {width:number,height:number,bits:Uint8Array,alpha:boolean,selected:number}

export function binaryMask(source:ImageSource,s:SilhouetteSettings):BinaryMask {
  const {pixels,width,height} = source
  const size = width*height
  if (!size || pixels.length!==4*size) throw new Error('Invalid pixel data.')
  const alpha = s.channel==='Alpha' || (s.channel==='Auto' && pixels.some((v,i) => i%4===3 && v<255))
  const darkness = alpha ? undefined : luminance(pixels,true)
  const bits = new Uint8Array(size)
  for (let i=0;i<size;i++) {
    // Brightness uses a white background when a transparent image is composited.
    const foreground = darkness ? Math.round(255*(1-darkness[i]))<s.threshold : pixels[4*i+3]>=s.threshold
    bits[i] = Number(foreground!==s.invert)
  }
  const labels = new Int32Array(size), queue = new Int32Array(size)
  const counts = [0]
  let largest = 0
  function flood(start:number,label:number) {
    const value = bits[start]
    let end = 0, boundary = false
    function add(i:number) {
      if (bits[i]===value && !labels[i]) {
        labels[i] = label
        queue[end++] = i
      }
    }
    add(start)
    for (let k=0;k<end;k++) {
      const i = queue[k], x = i%width
      if (!x || x===width-1 || i<width || i>=size-width) boundary = true
      if (x) add(i-1)
      if (x<width-1) add(i+1)
      if (i>=width) add(i-width)
      if (i<size-width) add(i+width)
    }
    return {end,boundary}
  }
  for (let i=0;i<size;i++) if (bits[i] && !labels[i]) {
    const id = counts.length
    counts.push(flood(i,id).end)
    if (counts[id]>counts[largest]) largest=id
  }
  const minimum = s.removeSpecks ? Math.max(2,Math.ceil(size/10000)) : 1
  for (let i=0;i<size;i++) {
    const id = labels[i]
    bits[i] = Number(id!==0 && (id===largest || (s.allRegions && counts[id]>=minimum)))
  }
  if (!s.preserveOpenings) {
    labels.fill(0)
    for (let i=0;i<size;i++) if (!bits[i] && !labels[i]) {
      const {end,boundary} = flood(i,1)
      if (!boundary) for (let j=0;j<end;j++) bits[queue[j]]=1
    }
  }
  return {width,height,bits,alpha,selected:bits.reduce((sum,v) => sum+v,0)}
}
