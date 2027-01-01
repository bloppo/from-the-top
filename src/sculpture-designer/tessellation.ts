import { diameter } from './geometry'
import { projectToSphere } from './projection'
import { buildSculpture } from './topology'
import type { Point, Sculpture, TessellationSettings } from './types'
import { validateSubdivision } from './validation'

export const initialSettings: TessellationSettings = { frequency: 1, projection: 'Flat', preserveDiameter: true }

export function tessellate(base: Sculpture, settings: TessellationSettings): Sculpture {
  const n = settings.frequency
  if (!Number.isInteger(n) || n < 1 || n > 4) throw new RangeError('Frequency must be 1 to 4')
  if (n === 1) return base
  const radius = diameter(base) / 2
  const points: Point[] = []
  const faces: number[][] = []
  const parents: string[] = []
  const indices = new Map<string, number>()

  function subdivide(ids: string[], corners: Point[], parent: string) {
    // Integer barycentric weights identify edge samples identically in either winding.
    function sample(i: number, j: number) {
      const weights = [n-i-j,i,j]
      const key = ids.flatMap((id,k) => weights[k] ? [id + ':' + weights[k]] : []).sort().join('|')
      const known = indices.get(key)
      if (known !== undefined) return known
      const coordinate = (axis: number) => corners.reduce((s,p,k) => s + p[axis]*weights[k], 0)/n
      const point: Point = [coordinate(0),coordinate(1),coordinate(2)]
      const index = points.length
      points.push(settings.projection === 'Flat' ? point : projectToSphere(point,radius))
      indices.set(key,index)
      return index
    }
    for (let i=0; i<n; i++) {
      for (let j=0; j<n-i; j++) {
        const b = sample(i+1,j)
        const c = sample(i,j+1)
        faces.push([sample(i,j),b,c])
        parents.push(parent)
        if (i+j < n-1) {
          faces.push([b,sample(i+1,j+1),c])
          parents.push(parent)
        }
      }
    }
  }

  for (const panel of base.panels) {
    const v = panel.vertices
    if (v.length === 3) {
      subdivide(v.map(p => p.id), v.map(p => p.position), panel.id)
    } else {
      // A center fan treats every side of a regular polygon symmetrically.
      const mean = (axis: number) => v.reduce((s,p) => s + p.position[axis],0)/v.length
      const center: Point = [mean(0),mean(1),mean(2)]
      v.forEach((a,i) => {
        const b = v[(i+1)%v.length]
        subdivide([panel.id,a.id,b.id],[center,a.position,b.position],panel.id)
      })
    }
  }
  const mesh = buildSculpture(points,faces)
  mesh.panels.forEach((panel,i) => { panel.basePanelId = parents[i] })
  validateSubdivision(base,mesh,settings)
  return mesh
}
