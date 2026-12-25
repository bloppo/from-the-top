import { useEffect, useState } from 'react'
import { authenticatedFetch } from './auth'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from './components/ui/dialog'

type AuditEvent = {
  id: number | string
  event_type: string
  actor_username: string | null
  target_username: string | null
  metadata: {
    role?: string
    previousRoles?: string[]
    newRoles?: string[]
    previousDisabled?: boolean
    disabled?: boolean
    changedPassword?: boolean
    changedRole?: boolean
    added?: string[]
    removed?: string[]
    revokedCount?: number
  }
  ip_address?: string | null
  created_at: string
}

const eventTypes = [
  'login_succeeded', 'login_failed', 'login_throttled', 'login_rejected_seeded_account',
  'logout', 'user_created', 'user_updated', 'role_created', 'role_updated', 'role_deleted',
  'session_revoked', 'sessions_revoked',
]

function details(event: AuditEvent) {
  const data = event.metadata
  const rows = [
    ['Performed by', event.actor_username ?? 'System'],
    ['Target account', event.target_username ?? '?'],
    ['Time', new Date(event.created_at).toLocaleString()],
    ['IP address', event.ip_address ?? 'Unavailable'],
  ]
  if (data.role) rows.push(['Role', data.role])
  if (data.previousRoles) rows.push(['Previous roles', data.previousRoles.join(', ') || 'None'])
  if (data.newRoles) rows.push(['New roles', data.newRoles.join(', ') || 'None'])
  if (data.previousDisabled !== undefined) rows.push(['Previous status', data.previousDisabled ? 'Disabled' : 'Active'])
  if (data.disabled !== undefined) rows.push(['New status', data.disabled ? 'Disabled' : 'Active'])
  if (data.changedPassword) rows.push(['Password reset', 'Yes'])
  if (data.added?.length) rows.push(['Permissions added', data.added.join(', ')])
  if (data.removed?.length) rows.push(['Permissions removed', data.removed.join(', ')])
  if (data.revokedCount !== undefined) rows.push(['Sessions revoked', String(data.revokedCount)])
  return rows
}

export default function AuditLog() {
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [selected, setSelected] = useState<AuditEvent | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [filters, setFilters] = useState({ search: '', type: '', from: '', to: '' })
  const [query, setQuery] = useState('limit=100')
  const [revision, setRevision] = useState(0)
  const field = 'min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-sm'

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    authenticatedFetch('/api/audit-log?' + query, { signal })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const rows: AuditEvent[] = await response.json()
        if (!signal.aborted) {
          setEvents(rows)
          setStatus('ready')
        }
      })
      .catch(() => { if (!signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [query, revision])

  function applyFilters(clear = false) {
    const params = new URLSearchParams({ limit: '100' })
    if (clear) setFilters({ search: '', type: '', from: '', to: '' })
    else {
      if (filters.search.trim()) params.set('search', filters.search.trim())
      if (filters.type) params.set('type', filters.type)
      if (filters.from) params.set('from', new Date(filters.from + 'T00:00:00').toISOString())
      if (filters.to) {
        const until = new Date(filters.to + 'T00:00:00')
        until.setDate(until.getDate() + 1)
        params.set('until', until.toISOString())
      }
    }
    setStatus('loading')
    setQuery(params.toString())
    setRevision((value) => value + 1)
  }

  return (
    <section role="tabpanel" aria-labelledby="audit-tab" className="page-card space-y-4">
      <h2 className="text-2xl font-semibold">Audit log</h2>
      <form className="flex flex-wrap items-end gap-3 text-sm" onSubmit={(event) => {
        event.preventDefault()
        applyFilters()
      }}>
        <label className="grid min-w-0 grow gap-1">Search
          <input className={field} type="search" placeholder="Username, role or action" maxLength={128}
            value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        </label>
        <label className="grid min-w-0 gap-1">Event type
          <select className={field} value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
            <option value="">All events</option>
            {eventTypes.map((name) => <option key={name} value={name}>{name.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <label className="grid gap-1">From
          <input className={field} type="date" value={filters.from} max={filters.to || '9999-12-31'}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        </label>
        <label className="grid gap-1">Through
          <input className={field} type="date" min={filters.from} max="9999-12-31" value={filters.to}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        </label>
        <button className="action-primary">Apply</button>
        <button className="action-secondary" type="button" onClick={() => applyFilters(true)}>Clear</button>
      </form>
      {status === 'loading' && <p role="status">Loading audit events...</p>}
      {status === 'error' && <p role="alert">Unable to load audit events.</p>}
      {status === 'ready' && !events.length && <p>No audit events found.</p>}
      {status === 'ready' && events.length > 0 && (
        <>
          <p className="text-xs text-slate-600">Showing up to 100 most recent matches.</p>
          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-slate-600">
                <tr>{['Event', 'Actor', 'Target', 'Time', 'Actions'].map((name) =>
                  <th className="px-4 py-3" scope="col" key={name}>{name}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {events.map((event) => (
                  <tr key={event.id} className="odd:bg-blue-50 even:bg-blue-100">
                    <th scope="row" className="px-4 py-2 font-medium">{event.event_type}</th>
                    <td className="px-4 py-2">{event.actor_username || 'System'}</td>
                    <td className="px-4 py-2">{event.target_username || event.metadata.role || '?'}</td>
                    <td className="whitespace-nowrap px-4 py-2">{new Date(event.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2">
                      <button className="rounded-lg bg-blue-200 px-4 py-2 hover:bg-blue-300" onClick={() => setSelected(event)}>Details</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null) }}>
        {selected && (
          <DialogContent className="max-h-[90dvh] overflow-auto">
            <DialogTitle className="capitalize">{selected.event_type.replaceAll('_', ' ')}</DialogTitle>
            <DialogDescription>Audit event details</DialogDescription>
            <dl className="divide-y divide-slate-200 text-sm">
              {details(selected).map(([key, value]) => (
                <div key={key} className="grid gap-1 py-2 sm:grid-cols-2">
                  <dt className="text-slate-600">{key}</dt><dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <DialogClose className="action-primary justify-self-end">Close</DialogClose>
          </DialogContent>
        )}
      </Dialog>
    </section>
  )
}
