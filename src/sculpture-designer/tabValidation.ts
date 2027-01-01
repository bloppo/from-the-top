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

// A fold shifted into the panel occupies a strip between the nominal edge and its center line.
function inwardStrip(tab:JoiningTab) {
  const g = tab.geometry
  if (!g?.fold || !tab.bend || tab.bend.shift >= 0) return
  return [g.points[0],g.points[3],g.fold[1],g.fold[0]]
}

export function checkTabs(tabs:JoiningTab[]) {
  for (let i=0;i<tabs.length;i++) {
    const a = tabs[i]
    if (!a.geometry) continue
    for (const b of tabs.slice(i+1)) {
      const first = inwardStrip(a), second = inwardStrip(b)
      if (b.geometry && (overlaps(a.geometry.points,b.geometry.points) ||
          (first && second && overlaps(first,second)))) {
        a.error = 'Overlaps '+b.edgeId
        b.error = 'Overlaps '+a.edgeId
      }
    }
  }
}
