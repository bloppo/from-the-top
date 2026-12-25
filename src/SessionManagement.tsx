import { useEffect, useState } from 'react'
import { authenticatedFetch, useAuth } from './auth'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './components/ui/dialog'

type ActiveSession = {
  reference: string
  username: string
  role: string | null
  loggedInAt: number
  expiresAt: number
  current: boolean
}

export default function SessionManagement() {
  const { permissions, endSession } = useAuth()
  const canRevoke = permissions.includes('sessions:revoke')
  const [rows, setRows] = useState<ActiveSession[]>([])
  const [selection, setSelection] = useState<{ row: ActiveSession; all: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    authenticatedFetch('/api/sessions', { signal })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const sessions: ActiveSession[] = await response.json()
        if (!signal.aborted) setRows(sessions)
      })
      .catch(() => { if (!signal.aborted) setError('Unable to load sessions.') })
      .finally(() => { if (!signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [revision])

  function refresh() {
    setError('')
    setRows([])
    setLoading(true)
    setRevision((value) => value + 1)
  }

  async function revoke() {
    if (!selection || busy || !canRevoke) return
    const { row, all } = selection
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const path = all ? 'user/' + encodeURIComponent(row.username) : encodeURIComponent(row.reference)
      const response = await authenticatedFetch('/api/sessions/' + path, { method: 'DELETE' })
      if (!response.ok) {
        setError(response.status === 404 ? 'Session already ended. Refresh the list.' : 'Unable to revoke sessions.')
        return
      }
      const result: { current: boolean; revokedCount: number } = await response.json()
      if (result.current) {
        endSession()
        return
      }
      setMessage(`Revoked ${result.revokedCount} session(s) for ${row.username}.`)
      refresh()
    } catch {
      setError('Unable to confirm revocation. Refresh the list.')
    } finally {
      setSelection(null)
      setBusy(false)
    }
  }

  return (
    <section role="tabpanel" aria-labelledby="sessions-tab" className="page-card space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Active sessions</h2>
        <button className="action-secondary" disabled={loading || busy} onClick={() => { setMessage(''); refresh() }}>Refresh</button>
      </header>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {message && <p role="status">{message}</p>}
      {loading && <p role="status">Loading sessions...</p>}
      {!loading && !error && !rows.length && <p>No active sessions.</p>}
      {rows.length > 0 && (
        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-slate-600">
              <tr>
                {['Username', 'Role', 'Signed in', 'Expires'].map((name) => (
                  <th key={name} scope="col" className="px-4 py-3">{name}</th>
                ))}
                {canRevoke && <th scope="col" className="px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((row) => (
                <tr key={row.reference} className="odd:bg-blue-50 even:bg-blue-100">
                  <th scope="row" className="px-4 py-3 text-left font-medium">
                    {row.username}
                    {row.current && <span className="ml-2 rounded-full bg-blue-200 px-2 py-1 text-xs text-blue-900">Current</span>}
                  </th>
                  <td className="px-4 py-3">{row.role ?? '?'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{new Date(row.loggedInAt).toLocaleString()}</td>
                  <td className="whitespace-nowrap px-4 py-3">{new Date(row.expiresAt).toLocaleString()}</td>
                  {canRevoke && (
                    <td className="whitespace-nowrap px-4 py-2">
                      <button className="rounded-lg bg-blue-200 px-3 py-2 hover:bg-blue-300" onClick={() => setSelection({ row, all: false })}>Revoke</button>
                      <button className="ml-2 rounded-lg px-3 py-2 text-red-800 hover:bg-red-50" onClick={() => setSelection({ row, all: true })}>Revoke all</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!selection} onOpenChange={(open) => { if (!open && !busy) setSelection(null) }}>
        {selection && (
          <DialogContent>
            <DialogTitle>Revoke {selection.all ? 'all sessions' : 'this session'}?</DialogTitle>
            <DialogDescription>
              {selection.row.username} will be signed out {selection.all ? 'on all devices' : 'of this session'}.
              {rows.some((item) => item.current && item.username === selection.row.username &&
                (selection.all || selection.row.current)) && ' This includes your current session.'}
            </DialogDescription>
            <div className="flex justify-end gap-3">
              <button className="action-secondary" disabled={busy} onClick={() => setSelection(null)}>Cancel</button>
              <button className="rounded-lg bg-red-700 px-4 py-2 text-sm text-white" disabled={busy} onClick={revoke}>
                {busy ? 'Revoking...' : 'Confirm revocation'}
              </button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  )
}
