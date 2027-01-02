import { inset, oneContour, signedArea } from './ribOffsets'
import type { Point2D } from './types'

// Coordinates are in millimeters. Positive Clipper inset shrinks the contour.
export function compensateContour(points:Point2D[],kerf:number,hole:boolean) {
  if (!kerf) return points
  const result = oneContour(inset(points,(hole ? 1 : -1)*kerf/2),
    'Kerf collapsed or split a contour. Check openings and measured width.')
  const change = Math.abs(signedArea(result))-Math.abs(signedArea(points))
  if (hole ? change>=0 : change<=0) throw new Error('Kerf is below drawing precision or invalid.')
  return result
}
