import type { FlatPanel, PanelPattern } from './types'

// Compare all chords in cyclic order. Reflections reverse the order and cannot
// match unless the panel itself has a line of symmetry.
const tolerance = 1e-6 // millimeters

export function equivalent(a: FlatPanel,b: FlatPanel) {
  const n = a.vertices.length
  if (n !== b.vertices.length) return false
  return b.vertices.some((_,offset) => {
    for (let i=0;i<n;i++) {
      const left = a.fabrication?.tabs[i], right = b.fabrication?.tabs[(i+offset)%n]
      if (!!left !== !!right) return false
      if (left && right) {
        if (left.direction !== right.direction || !!left.bend !== !!right.bend) return false
        if (left.bend && right.bend && (Math.abs(left.bend.depth-right.bend.depth) > tolerance ||
            Math.abs(left.bend.shift-right.bend.shift) > tolerance)) return false
        const x = left.dimensions, y = right.dimensions
        // A cleared number input produces NaN. Keep identical invalid drafts grouped.
        if (!!left.error !== !!right.error || x.shape !== y.shape || !Object.is(x.depth,y.depth) ||
            !Object.is(x.clearance,y.clearance) || (x.shape === 'Trapezoidal' && !Object.is(x.taper,y.taper))) return false
      }
      const p = a.vertices[i], q = b.vertices[(i+offset)%n]
      for (let j=i+1;j<n;j++) {
        const r = a.vertices[j], s = b.vertices[(j+offset)%n]
        if (Math.abs(Math.hypot(p.x-r.x,p.y-r.y)-Math.hypot(q.x-s.x,q.y-s.y)) > tolerance) return false
      }
    }
    return true
  })
}

export function groupPatterns(panels: FlatPanel[]) {
  const patterns: PanelPattern[] = []
  const byPanel = new Map<string,PanelPattern>()
  const buckets = new Map<string,PanelPattern[]>()
  let totalArea = 0, totalPerimeter = 0
  for (const panel of panels) {
    totalArea += panel.area
    totalPerimeter += panel.perimeter
    // Four shifted grids ensure a shared bucket even across a rounding boundary.
    // Each of three dimensions can straddle at most one grid boundary.
    const lengths = panel.edges.map(e => e.length).sort((a,b) => a-b)
    const dimensions = [lengths[0], lengths[Math.floor(lengths.length/2)], lengths[lengths.length-1]]
    const keys = [0,1,2,3].map(shift => lengths.length + ':' + shift + ':' +
      dimensions.map(x => Math.floor(x/(8*tolerance)+shift/4)).join(','))
    let pattern: PanelPattern | undefined
    for (const key of keys) {
      pattern = buckets.get(key)?.find(p => equivalent(panel,p.representative))
      if (pattern) break
    }
    if (!pattern) {
      pattern = {code:'A'+String(patterns.length+1).padStart(2,'0'), representative:panel, panels:[]}
      patterns.push(pattern)
      for (const key of keys) {
        const group = buckets.get(key) ?? []
        group.push(pattern)
        buckets.set(key,group)
      }
    }
    pattern.panels.push(panel)
    byPanel.set(panel.id,pattern)
  }
  return { patterns, byPanel, totalArea, totalPerimeter }
}
