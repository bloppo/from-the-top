import { ShapeUtils, Vector2 } from 'three'
import { validateRegions } from './contourValidation'
import type { ContourRegion, MeshGeometry, Point, Point2D } from './types'

function triangulate({outer,holes}:ContourRegion,points:Point2D[]) {
  // Earcut may simplify a horizontal bridge between aligned holes. Rotate only
  // its working coordinates and keep the original vertex indices for the mesh.
  for (const angle of [0,.371,.913]) {
    const c=Math.cos(angle),s=Math.sin(angle)
    const vectors=(ring:Point2D[]) => ring.map(p => new Vector2(p.x*c-p.y*s,p.x*s+p.y*c))
    const faces=ShapeUtils.triangulateShape(vectors(outer),holes.map(vectors))
    if (faces.length!==points.length+2*holes.length-2) continue
    if (faces.every(([i,j,k]) => {
      const a=points[i], b=points[j], d=points[k]
      return (b.x-a.x)*(d.y-a.y)>(b.y-a.y)*(d.x-a.x)
    })) return faces
  }
  throw new Error('Incomplete cap triangulation. Adjust smoothing or simplification.')
}

export function extrusionGeometry(regions:ContourRegion[],depth:number):MeshGeometry {
  if (!Number.isFinite(depth) || depth<=0) throw new Error('Enter a positive extrusion depth.')
  const {panels} = validateRegions(regions)
  const positions:Point[]=[], triangles:Point[]=[]
  for (const {outer,holes} of regions) {
    const offset=positions.length
    const rings=[outer,...holes], points=rings.flat(), n=points.length
    for (const z of [depth/2,-depth/2]) for (const p of points) positions.push([p.x,p.y,z])
    const faces=triangulate({outer,holes},points)
    for (const [i,j,k] of faces) {
      const a=offset+i,b=offset+j,c=offset+k
      triangles.push([a,b,c],[a+n,c+n,b+n])
    }
    // Positive exteriors and negative openings both keep material on the left.
    let start=offset
    for (const ring of rings) {
      for (let i=0;i<ring.length;i++) {
        const a=start+i,b=start+(i+1)%ring.length
        triangles.push([b,a,a+n],[b,a+n,b+n])
      }
      start+=ring.length
    }
  }
  if (triangles.length!==panels) throw new Error('Incomplete cap triangulation. Adjust smoothing or simplification.')
  return {positions,triangles}
}
