import type { JoiningTab } from './types'

export default function CompensationProperties({tab}:{tab:JoiningTab}) {
  const b = tab.bend
  if (tab.error) return <p className="text-red-800">{tab.error}</p>
  if (!b) return null
  return <section className="space-y-1 text-xs tabular-nums">
    <h3 className="font-semibold">Bend estimate · {tab.edgeId} (mm)</h3>
    <table className="w-full text-right">
      <thead><tr><th/><th>Nominal</th><th>Developed</th></tr></thead>
      <tbody>
        <tr><th className="text-left">Depth</th><td>{tab.dimensions.depth.toFixed(3)}</td><td>{b.depth.toFixed(3)}</td></tr>
        <tr><th className="text-left">Fold offset</th><td>0</td><td>{b.shift.toFixed(3)}</td></tr>
      </tbody>
    </table>
    <p>Allowance {b.allowance.toFixed(3)} · Deduction {b.deduction.toFixed(3)}</p>
    <p>Setbacks · Inside {b.inside.toFixed(3)} · Outside {b.outside.toFixed(3)}</p>
    <p>Negative offsets move toward the panel.</p>
  </section>
}
