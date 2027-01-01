import { profiles } from './materialProfiles'
import type { FlatPanel, MaterialProfile, Point2D } from './types'

export function materialError(m:MaterialProfile) {
  if (!m || typeof m.name !== 'string' || !Object.hasOwn(profiles,m.name) ||
      !['Inside','Outside'].includes(m.reference) ||
      ![m.enabled,m.showOriginal,m.showCompensated].every(v => typeof v === 'boolean')) return 'Invalid material profile.'
  if (!Number.isFinite(m.thickness) || m.thickness <= 0) return 'Thickness must be positive.'
  if (!Number.isFinite(m.radius) || m.radius < 0) return 'Inside radius must be zero or greater.'
  if (!Number.isFinite(m.kFactor) || m.kFactor < 0 || m.kFactor > 1) return 'K-factor must be between 0 and 1.'
  if (!Number.isFinite(m.correction)) return 'Enter a finite bend allowance correction.'
}

// Supported panels are convex with counterclockwise local vertices.
export function insidePanel(panel:FlatPanel,p:Point2D) {
  return panel.edges.every(({start:a,end:b,length}) =>
    (b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x) >= -1e-9*length)
}
