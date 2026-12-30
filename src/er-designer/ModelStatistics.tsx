import { statistics, type DictionaryRow } from './documentationGenerator'
import type { Model } from './types'

export default function ModelStatistics({ model, rows }: { model: Model, rows: DictionaryRow[] }) {
  return <div>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      {Object.entries(statistics(model, rows)).map(([label, value]) =>
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3" key={label}>
          <dt className="text-xs font-medium text-blue-900">{label}</dt>
          <dd className="text-2xl font-semibold tabular-nums text-slate-950">{value}</dd>
        </div>)}
    </dl>
    <p className="mt-2 text-xs text-slate-600">Coverage counts tables and columns with a description or business definition.</p>
  </div>
}
