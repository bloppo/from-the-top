import type { GeneratedFile } from './types.ts'

const app = /* language=TEXT */ `import { useState } from 'react'
import { project, resources, label, type Resource } from './model'
import Records from './pages/Records'
import Command from './pages/Command'

const pages = resources.filter(r => r.kind !== 'type')
export default function App() {
  const [page, open] = useState<Resource>()
  const [collapsed, collapse] = useState(false)
  const roots = pages.filter(r => r.kind === 'root')
  const commands = pages.filter(r => r.kind === 'command')
  function nav(items: Resource[]) {
    return items.map(r => <button key={r.name} aria-current={page === r ? 'page' : undefined}
      onClick={() => open(r)}>{r.title}</button>)
  }
  return <div className="shell min-h-screen md:flex">
    <aside className={collapsed ? 'compact' : ''}>
      <button aria-expanded={!collapsed} onClick={() => collapse(!collapsed)}>{collapsed ? 'Expand' : 'Collapse'}</button>
      {!collapsed && <nav aria-label="Application">
        <strong>{project}</strong>
        <button aria-current={!page ? 'page' : undefined} onClick={() => open(undefined)}>Dashboard</button>
        {roots.length > 0 && <h2>Records</h2>}{nav(roots)}
        {commands.length > 0 && <h2>Commands</h2>}{nav(commands)}
      </nav>}
    </aside>
    <main className="flex-1 min-w-0 p-5 md:p-9">
      <small>{project}</small>
      {!page ? <>
        <h1>Dashboard</h1>
        <p>{roots.length} collections · {commands.length} commands</p>
        <div className="cards grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pages.map(r => <button key={r.name} onClick={() => open(r)}>
            <small>{r.kind === 'root' ? 'Browse records' : 'Run command'}</small>
            <strong>{r.title} →</strong>
            <span>{r.fields.map(f => label(f.name)).join(' · ')}</span>
          </button>)}
        </div>
        {!pages.length && <p>Add aggregate roots or commands to the model to create screens.</p>}
      </> : page.kind === 'root' ? <Records key={page.name} resource={page} /> : <Command key={page.name} resource={page} />}
    </main>
  </div>
}
`

const command = /* language=TEXT */ `import { useState } from 'react'
import type { Resource } from '../model'
import RecordForm from '../forms/RecordForm'
import { api, type Payload } from '../services/api'

export default function Command({ resource }: { resource: Resource }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  async function submit(body: Payload) {
    setBusy(true)
    setError('')
    setSuccess(false)
    try { await api.execute(resource.route, body); setSuccess(true) }
    catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }
  return <>
    <h1>{resource.title}</h1>
    <section className="panel max-w-2xl">
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">Command completed.</p>}
      <RecordForm resource={resource} submit={submit} busy={busy} action={'Run ' + resource.title} />
    </section>
  </>
}
`

const records = /* language=TEXT */ `import { useEffect, useState } from 'react'
import { label, type Resource } from '../model'
import RecordForm from '../forms/RecordForm'
import { api, type Payload, type Snapshot } from '../services/api'
import Modal from '../components/Modal'

type Editor = { mode: 'New' } | { mode: 'Edit' | 'Delete'; row: Snapshot }

function display(value: unknown) {
  if (value == null) return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export default function Records({ resource }: { resource: Resource }) {
  const [rows, setRows] = useState<Snapshot[]>([])
  const [editor, edit] = useState<Editor>()
  const [query, search] = useState('')
  const [refresh, reload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const title = label(resource.name)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    api.list(resource.route, controller.signal).then(data => {
      if (!controller.signal.aborted) setRows(data)
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message)
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [resource.route, refresh])

  function close() { edit(undefined); setError('') }
  async function save(body: Payload) {
    if (!editor || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (editor.mode === 'Delete') {
        await api.remove(resource.route, editor.row.id)
        setRows(items => items.filter(r => r.id !== editor.row.id))
        setNotice(title + ' deleted.')
      } else {
        const saved = editor.mode === 'New' ? await api.create(resource.route, body) :
          await api.update(resource.route, editor.row.id, body)
        setRows(items => [saved, ...items.filter(r => r.id !== saved.id)])
        search('')
        setNotice(title + ' saved.')
      }
      close()
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }
  const visible = rows.filter(row => [row.id, ...Object.values(row.data)].some(v =>
    display(v).toLowerCase().includes(query.trim().toLowerCase())))
  return <>
    <div className="bar flex flex-wrap items-center justify-between gap-3">
      <h1>{resource.title}</h1>
      <button className="primary" disabled={loading} onClick={() => { setError(''); edit({ mode: 'New' }) }}>New {title}</button>
    </div>
    <section className="panel">
      <div className="bar flex flex-wrap items-center justify-between gap-3">
        <input type="search" placeholder="Search records" aria-label="Search records" value={query} onChange={e => search(e.target.value)} />
        <button disabled={loading} onClick={() => { setNotice(''); reload(n => n + 1) }}>Refresh</button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {!editor && error && <p role="alert">{error}</p>}
      {loading ? <p role="status">Loading…</p> : !error || editor ? <div className="scroll overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr>{resource.fields.length ? resource.fields.map(f => <th key={f.name}>{label(f.name)}</th>) : <th>ID</th>}<th>Actions</th></tr></thead>
          <tbody>{visible.map(row => <tr key={row.id}>
            {resource.fields.length ? resource.fields.map(f => <td key={f.name}>{display(row.data[f.name])}</td>) : <td>{row.id}</td>}
            <td><button onClick={() => edit({ mode: 'Edit', row })}>Edit</button>{' '}
              <button className="danger" onClick={() => edit({ mode: 'Delete', row })}>Delete</button></td>
          </tr>)}</tbody>
        </table>
        {!visible.length && <p>{query ? 'No matches.' : 'No records yet.'}</p>}
      </div> : null}
    </section>
    {editor && <Modal title={editor.mode + ' ' + title} close={close} busy={busy}>
      {error && <p role="alert">{error}</p>}
      {editor.mode === 'Delete' ? <>
        <p>Permanently delete {title} {editor.row.id}?</p>
        <div className="actions flex justify-end gap-3">
          <button disabled={busy} onClick={close}>Cancel</button>
          <button className="danger" disabled={busy} onClick={() => save({})}>Confirm delete</button>
        </div>
      </> : <RecordForm resource={resource} original={editor.mode === 'Edit' ? editor.row.data : undefined}
        busy={busy} submit={save} cancel={close} action="Save" />}
    </Modal>}
  </>
}
`

const modal = /* language=TEXT */ `import { useEffect, useRef, type ReactNode } from 'react'

export default function Modal({ title, close, busy, children }: {
  title: string; close: () => void; busy: boolean; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="editor-title" onCancel={e => { e.preventDefault(); if (!busy) close() }}>
    <h2 id="editor-title">{title}</h2>
    {children}
  </dialog>
}
`

export function components(): GeneratedFile[] {
  return [
    { path: 'frontend/src/App.tsx', content: app },
    { path: 'frontend/src/components/Modal.tsx', content: modal },
    { path: 'frontend/src/pages/Command.tsx', content: command },
    { path: 'frontend/src/pages/Records.tsx', content: records },
  ]
}
