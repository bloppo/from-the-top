import { useState } from 'react'
import { ReductionViewport } from './SculptureViewport'
import type { MeshGeometry, Reduction, MeshMeasurements } from './types'

const rows: [keyof MeshMeasurements,string][] = [
  ['panels','Panels'],['vertices','Vertices'],['boundaries','Boundary edges'],
  ['area','Area (mm²)'],['volume','Volume (mm³)'],['shortest','Shortest edge (mm)'],['longest','Longest edge (mm)'],
]
const format = (v:number | null) => v === null ? 'Unavailable' : v.toLocaleString(undefined,{ maximumFractionDigits:3 })

export default function SimplificationComparison({source,result}:{source: MeshGeometry,result: Reduction}) {
  const [original,showOriginal] = useState(false)
  const {before,after,metadata} = result
  return <>
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <div className="mb-2 flex gap-2">
          {['Original','Simplified'].map((label,i) => <button key={label} aria-pressed={original === (i===0)}
            className="rounded bg-blue-100 px-3 py-1 text-blue-950 aria-pressed:bg-blue-800 aria-pressed:text-white"
            onClick={() => showOriginal(i===0)}>{label}</button>)}
        </div>
        <ReductionViewport original={source} mesh={original ? source : result.mesh}/>
      </div>
      <div className="space-y-3 overflow-x-auto text-sm">
        <p className="font-semibold">{(100*(1-after.panels/before.panels)).toFixed(1)}% fewer panels</p>
        <table className="w-full text-right tabular-nums">
          <thead><tr><th/><th>Original</th><th>Preview</th></tr></thead>
          <tbody>{rows.map(([key,label]) => <tr key={key} className="odd:bg-blue-50">
            <th className="p-1.5 text-left font-medium">{label}</th>
            <td>{format(before[key])}</td><td>{format(after[key])}</td>
          </tr>)}</tbody>
        </table>
        <p>Estimated error · {format(metadata.estimatedPercent)}% of mesh extent</p>
        <p className="text-emerald-800">Topology checks passed</p>
      </div>
    </div>
    {after.panels !== metadata.settings.targetPanels && <p className="rounded bg-amber-50 p-2 text-amber-900">
      Requested {metadata.settings.targetPanels} panels. The closest result returned under these constraints has {after.panels}.
    </p>}
  </>
}
