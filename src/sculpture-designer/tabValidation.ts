import type { JoiningTab, Point2D } from './types'

// Separating-axis test for convex outlines. Touching boundaries are allowed.
export function overlaps(a:Point2D[],b:Point2D[]) {
  for (const polygon of [a,b]) {
    for (let i=0;i<polygon.length;i++) {
      const p = polygon[i], q = polygon[(i+1)%polygon.length]
      const dx = q.x-p.x, dy = q.y-p.y
      const project = (v:Point2D) => (v.x-p.x)*dy-(v.y-p.y)*dx
      const x = a.map(project), y = b.map(project)
      const tolerance = 1e-9*Math.hypot(dx,dy)
      if (Math.max(...x) <= Math.min(...y)+tolerance || Math.max(...y) <= Math.min(...x)+tolerance) return false
    }
  }
  return true
}

export function checkTabs(tabs:JoiningTab[]) {
  for (let i=0;i<tabs.length;i++) {
    const a = tabs[i]
    if (!a.geometry) continue
    for (const b of tabs.slice(i+1)) {
      if (b.geometry && overlaps(a.geometry.points,b.geometry.points)) {
        a.error = 'Overlaps '+b.edgeId
        b.error = 'Overlaps '+a.edgeId
      }
    }
  }
}
