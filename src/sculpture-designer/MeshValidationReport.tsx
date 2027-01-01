import type { MeshReport } from './types'
import { validTopology } from './meshValidation'

export default function MeshValidationReport({ report }: { report: MeshReport }) {
  return <section className="space-y-1 rounded-lg bg-slate-100 p-3 text-sm">
    <h3 className="font-semibold">Mesh validation</h3>
    <p>Boundary edges · {report.boundaryEdges}</p>
    <p>Non-manifold edges · {report.nonManifoldEdges}</p>
    <p>Degenerate faces · {report.degenerateFaces}</p>
    <p>Winding conflicts · {report.inconsistentEdges}</p>
    {!validTopology(report) ? <p role="alert" className="text-red-800">Repair these faces or edges before importing.</p> :
      report.volumeAvailable ? <p className="text-emerald-800">Closed, consistently oriented mesh</p> :
      <p className="text-amber-900">Open or zero-volume mesh. Enclosed volume unavailable.</p>}
  </section>
}
