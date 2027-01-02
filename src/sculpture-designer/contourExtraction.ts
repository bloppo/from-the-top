import type { BinaryMask } from './binaryMask'
import type { ContourRegion, Point2D } from './types'
import { signedArea } from './ribOffsets'
import { inside } from './toolPathValidation'

// Directed pixel edges keep foreground on the right in image coordinates.
export function traceRegions({width,height,bits,selected}:BinaryMask):ContourRegion[] {
  if (!selected) throw new Error('No foreground. Adjust the threshold, channel or inversion.')
  const stride = width+1
  const edges = new Uint8Array(stride*(height+1))
  const delta = [1,stride,-1,-stride]
  for (let i=0;i<bits.length;i++) if (bits[i]) {
    const x=i%width, a=i+Math.floor(i/width)
    if (!bits[i-width]) edges[a]|=1
    if (x===width-1 || !bits[i+1]) edges[a+1]|=2
    if (!bits[i+width]) edges[a+stride+1]|=4
    if (!x || !bits[i-1]) edges[a+stride]|=8
  }
  const regions:ContourRegion[] = [], holes:Point2D[][] = []
  let corners=0
  for (let start=0;start<edges.length;start++) while (edges[start]) {
    const path:Point2D[]=[]
    let v=start, prev=-1
    do {
      const choices = edges[v]
      if (!choices) throw new Error('Incomplete outline.')
      const right = (prev+1)%4
      const direction = choices & (1<<right) ? right : 31-Math.clz32(choices)
      if (prev!==direction) {
        if (++corners>150000) throw new Error('Too much outline detail. Use a cleaner image or adjust the threshold.')
        path.push({x:v%stride,y:Math.floor(v/stride)})
      }
      edges[v] &= ~(1<<direction)
      v+=delta[direction]
      prev=direction
    } while (v!==start)
    if (signedArea(path)>0) regions.push({outer:path,holes:[]})
    else holes.push(path)
    if (regions.length+holes.length>1250) throw new Error('Too many contours. Reduce regions or fill openings.')
  }
  regions.sort((a,b) => signedArea(a.outer)-signedArea(b.outer))
  for (const hole of holes) {
    const owner = regions.find(region => inside(hole[0],region.outer))
    if (!owner) throw new Error('An opening touches the outline. Adjust the threshold.')
    owner.holes.push(hole)
  }
  return regions
}
