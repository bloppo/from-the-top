import { clip } from './ribOffsets'
import { intersections } from './ribIntersections'
import { footprint } from './ribGeometry'
import { prismBounds } from './gussetValidation'
import type { Gusset, Rib } from './types'

export function validateFrame(items:Rib[],gussets:Gusset[]) {
  const stock = gussets.filter(g => !g.error).map(g => ({g,...prismBounds(g.points)}))
  for (let i=0;i<items.length;i++) {
    const r = items[i]
    if (!r.paths.length) continue
    for (const b of items.slice(i+1)) {
      if (r.axis === b.axis || !b.paths.length || r.issues.length || b.issues.length) continue
      if (intersections(r,b).length) {
        r.issues.push('Stock remains in crossing with '+b.id)
        b.issues.push('Stock remains in crossing with '+r.id)
      }
    }
    for (const {g,low,high} of stock) {
      if (low[r.axis] >= r.station+r.thickness/2 || high[r.axis] <= r.station-r.thickness/2) continue
      const path = footprint(g.points,r)
      if (path.length >= 3 && clip(r.paths,[path],'intersection').length) {
        r.warnings.push('Interference with gusset '+g.id)
      }
    }
  }
}
