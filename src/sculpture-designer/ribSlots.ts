import { clip, inset, signedArea } from './ribOffsets'
import { intersections, intervals, strip } from './ribIntersections'
import type { Rib, RibSettings } from './types'

function slot(r:Rib,mate:Rib,start:number,end:number,extra:number,fromLow:boolean) {
  const width = mate.thickness+extra
  const range = intervals(r,mate,width).find(i => i.low <= end && i.high >= start)
  if (!range) return
  const low = fromLow ? range.low-0.01 : start
  const high = fromLow ? end : range.high+0.01
  const path = strip(r,mate,width,low,high)
  const web = r.thickness/2
  if (r.slots.some(s => clip([path],[s.path],'intersection').length)) {
    r.issues.push('Overlapping slots at '+mate.id+'.')
  }
  if (range.high-range.low-(high-low-0.01) < web) r.issues.push('Insufficient stock behind slot for '+mate.id+'.')
  r.slots.push({mate:mate.id,width,depth:high-low-0.01,path})
}

export function pairRibs(a:Rib,b:Rib,s:RibSettings) {
  if (a.axis === b.axis) {
    if (Math.abs(a.station-b.station) < (a.thickness+b.thickness)/2 &&
        clip(a.paths,b.paths,'intersection').length) {
      a.issues.push('Parallel overlap with '+b.id)
      b.issues.push('Parallel overlap with '+a.id)
    }
    return
  }
  for (const {left,right,low,high} of intersections(a,b)) {
    if (!s.automaticSlots && s.style !== 'Interlocking') {
      a.issues.push('Unresolved crossing with '+b.id)
      b.issues.push('Unresolved crossing with '+a.id)
      return
    }
    const midpoint = (low+high)/2
    slot(a,b,left.low,midpoint,s.slotClearance,true)
    slot(b,a,midpoint,right.high,s.slotClearance,false)
  }
}

export function cutSlots(r:Rib) {
  if (!r.slots.length) return
  const paths = clip(r.paths,r.slots.map(s => s.path),'difference')
  if (paths.length !== r.paths.length || paths.filter(p => signedArea(p) > 0).length !== 1) {
    r.issues.push('Slots split or collapse the profile.')
    return
  }
  const minWeb = r.thickness/2
  for (const s of r.slots) {
    if (s.depth <= 0 || s.width <= 0) r.issues.push('Invalid slot for '+s.mate)
  }
  // A web that disappears under erosion by half the minimum width is too narrow.
  if (paths.length === 1 && inset(paths[0],minWeb/2).length !== 1) r.issues.push('Insufficient material around slots.')
  r.paths = paths
}
