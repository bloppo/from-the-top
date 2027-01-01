import { buildSculpture } from './topology'
import { scale } from './geometry'
import type { Point } from './types'

const g = (1 + Math.sqrt(5)) / 2
const points: Point[] = [
  [-1,g,0], [1,g,0], [-1,-g,0], [1,-g,0],
  [0,-1,g], [0,1,g], [0,-1,-g], [0,1,-g],
  [g,0,-1], [g,0,1], [-g,0,-1], [-g,0,1],
]
export const icosahedronFaces = [
  [0,11,5], [0,5,1], [0,1,7], [0,7,10], [0,10,11],
  [1,5,9], [5,11,4], [11,10,2], [10,7,6], [7,1,8],
  [3,9,4], [3,4,2], [3,2,6], [3,6,8], [3,8,9],
  [4,9,5], [2,4,11], [6,2,10], [8,6,7], [9,8,1],
]

export function icosahedron(length: number) {
  if (!Number.isFinite(length) || length <= 0) throw new RangeError('Expected a positive edge length')
  return buildSculpture(points.map(p => scale(p, length / 2)), icosahedronFaces)
}
