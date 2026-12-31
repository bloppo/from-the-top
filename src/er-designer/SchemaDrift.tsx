import { useState } from 'react'
import { request, type DriftReport } from './api'
import { button } from './types'

export default function SchemaDrift({ id }: { id: string }) {
  const [report, setReport] = useState<DriftReport | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function check() {
    setBusy(true)
    setReport(null)
    setError('')
    try {
      setReport(await request<DriftReport>('GET', 'deployment/runs/' + encodeURIComponent(id) + '/drift'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to inspect schema.')
    } finally { setBusy(false) }
  }

  return <section className="space-y-2 border-t pt-3">
    <p>Compare the entire live schema with its latest successful deployment, across all models.</p>
    <button className={button} disabled={busy} onClick={() => void check()}>{busy ? 'Checking…' : 'Check schema drift'}</button>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {report && <>
      <p className="break-words text-slate-600">Baseline · {new Date(report.recordedAt).toLocaleString()} · {report.id}</p>
      <p role="status" className="font-semibold">{report.changes.length ? report.changes.length + ' differences detected' : 'No schema drift detected.'}</p>
      <ul className="max-h-56 overflow-auto">{report.changes.map((diff, i) =>
        <li key={i} className="break-words px-2 py-1 odd:bg-blue-50 even:bg-sky-100">
          <strong>{diff.change}</strong> · {diff.kind} · {diff.table}{diff.name && '.' + diff.name}
          {!!diff.fields?.length && ' (' + diff.fields.join(', ') + ')'}
        </li>)}</ul>
    </>}
  </section>
}
