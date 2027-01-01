import { signedArea } from './ribOffsets'
import type { Point2D, Rib, RibPattern } from './types'

export function measureRib(r:Rib) {
  const x = r.paths[0].map(v => v.x), y = r.paths[0].map(v => v.y)
  r.width = Math.max(...x)-Math.min(...x)
  r.height = Math.max(...y)-Math.min(...y)
  r.area = 0
  r.perimeter = 0
  for (const path of r.paths) {
    r.area += signedArea(path)
    path.forEach((p,i) => {
      const q = path[(i+1)%path.length]
      r.perimeter += Math.hypot(q.x-p.x,q.y-p.y)
    })
  }
  if (!(r.area > 0 && Number.isFinite(r.area+r.perimeter))) r.issues.push('Invalid cutting area.')
}

export function localPaths(r:Rib) {
  const left = Math.min(...r.paths[0].map(p => p.x)), top = Math.max(...r.paths[0].map(p => p.y))
  return r.paths.map(path => path.map(p => ({x:p.x-left,y:top-p.y})))
}

// Preserve orientation of cuts and holes while ignoring translation and starting vertex.
function key(path:Point2D[]) {
  const vertices = path.map(p => Math.round(p.x*1e5)+','+Math.round(p.y*1e5))
  const start = vertices.indexOf(vertices.reduce((a,b) => a < b ? a : b))
  return vertices.slice(start).concat(vertices.slice(0,start)).join(';')
}

export function groupRibs(items:Rib[]) {
  const groups = new Map<string,RibPattern>()
  for (const r of items) {
    if (r.issues.length || r.warnings.length) continue
    const id = r.thickness+':'+localPaths(r).map(key).join('|')
    let pattern = groups.get(id)
    if (!pattern) {
      pattern = {code:'RP'+String(groups.size+1).padStart(2,'0'),items:[]}
      groups.set(id,pattern)
    }
    pattern.items.push(r)
  }
  return [...groups.values()]
}
