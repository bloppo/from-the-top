import type { FlatPanel } from './types'

export function validateRibs(items:import('./types').Rib[]) {
  if (!items.length) throw new Error('No ribs available. Enable Generate ribs and check positions.')
  for (const r of items) {
    const issue = r.issues[0] ?? r.warnings[0]
    if (issue) throw new Error(r.id+' · '+issue+' Review in Ribs.')
    if (!r.paths.length || !(r.area > 0) || !Number.isFinite(r.area+r.perimeter) ||
        r.paths.some(path => path.length < 3 || path.some(p => !Number.isFinite(p.x+p.y)))) {
      throw new Error('Invalid rib profile '+r.id)
    }
  }
}

export function validateGussets(items:import('./types').Gusset[]) {
  if (!items.length) throw new Error('No gussets available. Check Generate gussets and eligible joints.')
  for (const g of items) {
    if (g.error || g.warning) throw new Error(g.id+' · '+(g.error ?? g.warning)+' Review in Gussets.')
    if (!(g.geometry.area > 0) || !Number.isFinite(g.geometry.area)) throw new Error('Invalid profile '+g.id)
  }
}

export function validateOutline(panel:FlatPanel) {
  const f = panel.fabrication
  if (f?.invalid) throw new Error(panel.id+' has invalid tabs. Correct them in Flat Panels before exporting.')
  for (const tab of f?.tabs ?? []) {
    if (!tab?.bend) continue
    const fold = tab.geometry?.fold
    if (tab.error || !fold || fold.some(p => !Number.isFinite(p.x+p.y)) ||
        !(tab.bend.depth > 0) || !(tab.bend.allowance > 0) ||
        Math.hypot(fold[0].x-fold[1].x,fold[0].y-fold[1].y) <= 1e-9) {
      throw new Error('Invalid compensated fold on '+tab.edgeId)
    }
  }
  const points = f?.outline ?? panel.vertices
  const {width,height} = f ?? panel
  if (!points || points.length < 3 || !Number.isFinite(width+height) || width <= 0 || height <= 0 ||
      points.some(p => !Number.isFinite(p.x+p.y))) throw new Error('Invalid outline for '+panel.id)
  const area = points.reduce((sum,p,i) => {
    const q = points[(i+1)%points.length]
    return sum+p.x*q.y-q.x*p.y
  },0)/2
  const expected = panel.area+(f?.tabArea ?? 0)
  if (!(area > 0) || !Number.isFinite(area+expected) || Math.abs(area-expected) > 1e-7*Math.max(1,expected)) {
    throw new Error('Inconsistent cutting area for '+panel.id)
  }
}
