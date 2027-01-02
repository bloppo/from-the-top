import MeshValidationReport from './MeshValidationReport'
import type { BinaryMask } from './binaryMask'
import type { ContourRegion } from './types'
import type { ReliefResult } from './imageGeneration'

export default function SilhouetteProperties({mask,regions,result}:{
  mask?:BinaryMask,regions?:ContourRegion[],result?:ReliefResult
}) {
  const holes = regions?.reduce((n,r) => n+r.holes.length,0) ?? 0
  return <aside className="space-y-2">
    <h3 className="font-semibold">Silhouette extrusion</h3>
    <p>Automatic selection uses opacity when transparency is present and dark pixels otherwise.</p>
    <p>Width fits the selected outline. Use zero smoothing and simplification for exact pixel edges.</p>
    {mask && <p>{mask.alpha ? 'Opacity' : 'Brightness'} · {mask.selected.toLocaleString()} selected pixels</p>}
    {result && regions && <>
      <p>{regions.length} {regions.length===1 ? 'region' : 'regions'} · {holes} {holes===1 ? 'opening' : 'openings'}</p>
      <p>{regions.length+holes} {regions.length+holes===1 ? 'contour' : 'contours'} · {result.design.mesh.positions.length} vertices</p>
      <p>{result.design.mesh.triangles.length} panels · {result.edges} edges</p>
      <p>Width × height × depth<br/>{result.size.map(n => n.toFixed(2)).join(' × ')} mm</p>
      {regions.length>1 && <p className="rounded bg-amber-50 p-2 text-amber-900">Separate regions form disconnected solids.</p>}
      <MeshValidationReport report={result.report}/>
    </>}
  </aside>
}
