import { clip, positive } from './ribOffsets'
import type { Rib } from './types'

export type Interval = {low:number,high:number}
export function strip(r:Rib,mate:Rib,width:number,low:number,high:number) {
  const x = mate.station-width/2, y = mate.station+width/2
  return positive([[x,low],[y,low],[y,high],[x,high]].map(([a,b]) => mate.axis === r.u ? {x:a,y:b} : {x:b,y:a}))
}

// Project only the stock inside the crossing member's slab onto their common axis.
export function intervals(r:Rib,mate:Rib,width=mate.thickness):Interval[] {
  const coordinate = mate.axis === r.u ? 'y' : 'x'
  const values = r.paths[0].map(p => p[coordinate])
  const region = strip(r,mate,width,Math.min(...values)-1,Math.max(...values)+1)
  return clip(r.paths,[region],'intersection').map(path => {
    const range = path.map(p => p[coordinate])
    return {low:Math.min(...range),high:Math.max(...range)}
  }).sort((a,b) => a.low-b.low)
}

export function intersections(a:Rib,b:Rib) {
  const first = intervals(a,b), second = intervals(b,a)
  return first.flatMap(left => second.flatMap(right => {
    const low = Math.max(left.low,right.low), high = Math.min(left.high,right.high)
    return high-low > 0.00002 ? [{left,right,low,high}] : []
  }))
}
