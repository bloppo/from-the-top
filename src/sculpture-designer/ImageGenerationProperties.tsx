import MeshValidationReport from './MeshValidationReport'
import { reliefGrid } from './imageSettings'
import type { ImageSource } from './imageLoader'
import type { ReliefResult } from './imageGeneration'
import type { ImageGenerationSettings } from './types'

export default function ImageGenerationProperties({source,settings,result}:{
  source:ImageSource,settings:ImageGenerationSettings,result?:ReliefResult
}) {
  const {columns,rows} = reliefGrid(source.widthPixels,source.heightPixels,settings.resolution)
  const count = 2*(columns-1)*(rows-1)+6*(columns+rows-2)
  return <aside className="space-y-3">
    <h3 className="font-semibold">Model properties</h3>
    <p>Sample grid · {columns} × {rows}</p>
    <p>{count.toLocaleString()} triangular panels</p>
    {result ? <>
      <p>{result.design.mesh.positions.length.toLocaleString()} vertices · {result.edges.toLocaleString()} edges</p>
      <p>Width × height × thickness<br/>{result.size.map(n => n.toFixed(2)).join(' × ')} mm</p>
      <MeshValidationReport report={result.report}/>
    </> : <p>Width × height<br/>{settings.width.toFixed(2)} × {(settings.width*source.heightPixels/source.widthPixels).toFixed(2)} mm</p>}
    <p className="rounded-lg bg-blue-50 p-3 text-blue-900">Lower resolution uses fewer panels. The base and side walls are included.</p>
  </aside>
}
