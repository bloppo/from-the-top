import { scale } from './geometry'
import type { Point } from './types'

export function projectToSphere(point: Point, radius: number): Point {
  const distance = Math.hypot(...point)
  if (!distance) throw new Error('Cannot project the origin')
  return scale(point, radius / distance)
}
