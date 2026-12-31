import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { request, type DeploymentRun } from './api'
import DeploymentDetails from './DeploymentDetails'
import { button, input } from './types'

const statuses = { committed: 'Success', failed: 'Failed', unknown: 'Uncertain' }
const colors = { committed: 'text-emerald-800', failed: 'text-red-800', unknown: 'text-amber-900' }
type Page = { items: DeploymentRun[], more: boolean }

export default function DeploymentHistoryDialog({ close }: { close: () => void }) {
  const [search, setSearch] = useState('')
  const [outcome, setOutcome] = useState('')
  const [offset, setOffset] = useState(0)
  const [selected, select] = useState<DeploymentRun | null>(null)
  const [page, setPage] = useState<Page | null>(null)
  const [error, setError] = useState('')
  const [refresh, reload] = useState(0)
  const query = new URLSearchParams({ search: search.trim(), outcome, offset: String(offset) }).toString()

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      request<Page>('GET', 'deployment/runs?' + query, undefined, controller.signal).then(data => {
        if (!controller.signal.aborted) setPage(data)
      }).catch(reason => { if (!controller.signal.aborted) setError(reason.message) })
    }, 200)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, refresh])

  function reset(next = 0) {
    setOffset(next)
    setPage(null)
    setError('')
    reload(n => n + 1)
  }

  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-5xl">
      <DialogTitle>Deployment History</DialogTitle>
      <DialogDescription>PostgreSQL deployments across all ER models, newest first. Historical SQL is read-only.</DialogDescription>
      {selected ? <DeploymentDetails id={selected.id} back={() => select(null)}/> : <>
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" className={input + ' min-w-48 flex-1'} aria-label="Search deployments"
            placeholder="Search model, user, database or schema" maxLength={100} value={search}
            onChange={e => { setSearch(e.target.value); reset() }}/>
          <select className={input + ' sm:w-44'} aria-label="Deployment status" value={outcome}
            onChange={e => { setOutcome(e.target.value); reset() }}>
            <option value="">All statuses</option>
            {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button className={button} onClick={() => reset()}>Refresh</button>
        </div>
        {error ? <p role="alert" className="text-red-800">{error}</p> :
          !page ? <p role="status">Loading deployments…</p> :
          !page.items.length ? <p>No matching deployments.</p> :
          <div className="max-h-[52dvh] overflow-auto rounded-lg border border-blue-200">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-blue-200 text-blue-950">
                <tr>{['Date', 'Model', 'Revision', 'Database / schema', 'User', 'Status', ''].map(label =>
                  <th key={label} className="px-3 py-2">{label}</th>)}</tr>
              </thead>
              <tbody>{page.items.map(item => <tr key={item.id} className="odd:bg-blue-50 even:bg-sky-100">
                <td className="px-3 py-2">{new Date(item.recordedAt).toLocaleString()}</td>
                <td className="max-w-48 break-words px-3">{item.modelName || item.modelId || '—'}</td>
                <td className="px-3">{item.revision ?? '—'}</td>
                <td className="px-3">{item.database} / {item.schema ?? '—'}</td>
                <td className="px-3">{item.actor ?? '—'}</td>
                <td className={'px-3 font-semibold ' + colors[item.outcome]}>{statuses[item.outcome]}</td>
                <td className="p-2"><button className={button} onClick={() => select(item)}>Details</button></td>
              </tr>)}</tbody>
            </table>
          </div>}
        <div className="flex items-center justify-end gap-3 text-sm">
          <button className={button} disabled={!offset} onClick={() => reset(offset - 25)}>Previous</button>
          Page {offset / 25 + 1}
          <button className={button} disabled={!page?.more} onClick={() => reset(offset + 25)}>Next</button>
        </div>
      </>}
    </DialogContent>
  </Dialog>
}
