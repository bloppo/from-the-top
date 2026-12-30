export const pageTemplate = String.raw`import { useEffect, useState } from 'react'
import { columns, deleteRow, getRow, grants, listRows, title, type Row } from './__Table__Api.js'
import __Table__Form, { fields } from './__Table__Form.js'

const button = 'rounded-md border border-blue-200 bg-blue-100 px-3 py-1.5 text-sm font-medium text-blue-900 hover:bg-blue-200 disabled:opacity-50'
const control = 'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm'
const sortable = fields.filter(f => !['json', 'unsupported'].includes(f.kind))
const pageSize = 25

function display(value: unknown) {
  if (value == null) return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export default function __Table__Page({ permissions }: { permissions: readonly string[] }) {
  if (!grants.findAll || !permissions.includes(grants.findAll)) return <p role="alert">Access denied.</p>
  return <Listing permissions={permissions}/>
}

function Listing({ permissions }: { permissions: readonly string[] }) {
  const [rows, setRows] = useState<Row[]>([])
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState({ name: '', value: '' })
  const [sort, setSort] = useState({ name: '', direction: 'asc' })
  const [editor, setEditor] = useState<Row | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [more, setMore] = useState(false)
  const [revision, refresh] = useState(0)
  const can = (grant: string | null) => !!grant && permissions.includes(grant)
  const editing = can(grants.update)
  const removing = can(grants.delete)
  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ limit: String(pageSize + 1), offset: String(page * pageSize) })
    if (sort.name) { params.set('sort', sort.name); params.set('direction', sort.direction) }
    if (filter.name) { params.set('filter', filter.name); params.set('value', filter.value) }
    setLoading(true)
    setError('')
    listRows(params, controller.signal).then(data => {
      if (controller.signal.aborted) return
      setRows(data.slice(0, pageSize))
      setMore(data.length > pageSize)
    }).catch(reason => {
      if (!controller.signal.aborted) {
        setError(reason.message)
        setRows([])
        setMore(false)
      }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [page, sort, filter, revision])

  async function act(row: Row, remove: boolean) {
    if (remove && !window.confirm('Delete this record from ' + title + '?')) return
    setError('')
    setBusy(true)
    try {
      if (remove) {
        await deleteRow(row)
        if (page > 0 && rows.length === 1) setPage(page - 1)
        refresh(n => n + 1)
      } else setEditor(await getRow(row))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Request failed.')
    } finally { setBusy(false) }
  }
  const visible = rows.filter(row => columns.some(name => display(row[name]).toLowerCase().includes(search.trim().toLowerCase())))
  return <section className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
    <header className="flex items-center justify-between">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {can(grants.create) && <button className={button} disabled={busy} onClick={() => setEditor(null)}>Create</button>}
    </header>
    <form className="flex flex-wrap gap-2" onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      setFilter({ name: String(data.get('field') ?? ''), value: String(data.get('value') ?? '') })
      setPage(0)
    }} onReset={() => { setFilter({ name: '', value: '' }); setSearch(''); setPage(0) }}>
      <input type="search" aria-label="Search this page" placeholder="Search this page" className={control}
        value={search} onChange={e => setSearch(e.target.value)}/>
      {sortable.length > 0 && <>
        <select name="field" aria-label="Filter column" className={control}>
          <option value="">All records</option>
          {sortable.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}
        </select>
        <input className={control} aria-label="Exact value" name="value" placeholder="Exact value"/>
        <button className={button}>Apply filter</button>
      </>}
      <button type="reset" className={button}>Clear</button>
    </form>
    {error && <div role="alert" className="text-red-800">{error} <button className={button} onClick={() => refresh(n => n + 1)}>Retry</button></div>}
    {loading ? <p role="status">Loading…</p> : <div className="min-w-0 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-blue-200 text-blue-950"><tr>
          {columns.map(name => <th className="whitespace-nowrap px-3 py-2" key={name}
            aria-sort={sort.name !== name ? 'none' : sort.direction === 'asc' ? 'ascending' : 'descending'}>
            {sortable.some(f => f.name === name) ? <button onClick={() => {
              setSort({ name, direction: sort.name === name && sort.direction === 'asc' ? 'desc' : 'asc' })
              setPage(0)
            }}>{name}{sort.name === name && (sort.direction === 'asc' ? ' ↑' : ' ↓')}</button> : name}
          </th>)}
          {(editing || removing) && <th className="px-3">Actions</th>}
        </tr></thead>
        <tbody>{visible.map((row, index) => <tr key={index} className="odd:bg-blue-50 even:bg-sky-100">
          {columns.map(name => <td key={name} className="max-w-80 break-words px-3 py-2">{display(row[name])}</td>)}
          {(editing || removing) && <td className="whitespace-nowrap px-3 py-2">
            {editing && <button className={button} disabled={busy} onClick={() => void act(row, false)}>Edit</button>}
            {removing && <button className="ml-2 rounded-md bg-red-50 px-3 py-1.5 text-red-800" disabled={busy}
              onClick={() => void act(row, true)}>Delete</button>}
          </td>}
        </tr>)}</tbody>
      </table>
      {!visible.length && !error && <p className="p-6 text-center text-slate-600">{rows.length ? 'No matches on this page.' : 'No records.'}</p>}
    </div>}
    <footer className="flex items-center justify-end gap-3 text-sm">
      <button disabled={loading || !page} className={button} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page + 1}</span>
      <button disabled={loading || !more} className={button} onClick={() => setPage(page + 1)}>Next</button>
    </footer>
    {editor !== undefined && (editor ? editing : can(grants.create)) &&
      <__Table__Form row={editor} permissions={permissions} close={() => setEditor(undefined)}
        saved={() => { setEditor(undefined); refresh(n => n + 1) }}/>}
  </section>
}
`

export const formTemplate = String.raw`const control = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900'
const button = 'rounded-md border border-blue-200 px-3 py-2 text-sm text-blue-900 hover:bg-blue-50 disabled:opacity-50'

function initial(field: Field, row: Row | null): Draft {
  const value = row?.[field.name]
  if (value == null) return {
    mode: !row && field.defaulted ? 'default' : field.nullable ? 'null' : 'value',
    text: field.kind === 'boolean' && !field.relation ? 'false' : '',
  }
  let text = field.kind === 'json' ? JSON.stringify(value, null, 2) : String(value)
  if (field.kind === 'timestamp') {
    text = text.replace(' ', 'T')
    if (field.zoned) {
      const date = new Date(text.replace(/([+-]\d\d)$/, '$1:00'))
      if (Number.isFinite(date.valueOf())) text = date.toISOString().slice(0, -1)
    } else text = text.replace(/(\.\d{3})\d+$/, '$1')
  }
  return { mode: 'value', text }
}

function convert(field: Field, draft: Draft): unknown {
  if (draft.mode === 'null') return null
  const value = draft.text
  const invalid = () => new Error('Check ' + field.name + '.')
  if (!value && (field.required || field.kind !== 'string')) throw invalid()
  if (field.pattern && !new RegExp(field.pattern).test(value)) throw invalid()
  if (field.kind === 'boolean') return value === 'true'
  if (field.kind === 'integer' || field.kind === 'number') {
    const n = Number(value)
    if (!Number.isFinite(n) || (field.kind === 'integer' && !Number.isInteger(n))) throw invalid()
    return n
  }
  if (field.kind === 'json') {
    try {
      const parsed: unknown = JSON.parse(value)
      if (parsed === null && !field.nullable) throw invalid()
      return parsed
    } catch { throw new Error('Enter valid JSON for ' + field.name + '.') }
  }
  if (field.kind === 'timestamp' && field.zoned) return value + 'Z'
  return value
}

function Lookup({ relation, value, change, name }: {
  relation: Relation, value: string, change: (text: string) => void, name: string
}) {
  const [choices, setChoices] = useState(new Map<string, string>())
  const [offset, setOffset] = useState(0)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    lookup(relation.path, offset, controller.signal).then(rows => {
      if (controller.signal.aborted) return
      setChoices(old => {
        const next = new Map(old)
        for (const item of rows) {
          const raw = item[relation.key]
          if (raw == null) continue
          const key = String(raw)
          const label = relation.label && item[relation.label]
          next.set(key, label ? String(label) + ' · ' + key : key)
        }
        return next
      })
      setMore(rows.length === 100)
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message) })
    return () => controller.abort()
  }, [relation, offset])
  return <>
    <select aria-label={name} required className={control} value={value} onChange={e => change(e.target.value)}>
      <option value="">Choose a record</option>
      {value && !choices.has(value) && <option value={value}>{value}</option>}
      {Array.from(choices, ([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    {more && <button type="button" className={button} onClick={() => { setMore(false); setOffset(offset + 100) }}>Load more</button>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </>
}

export default function __Table__Form({ row, permissions, close, saved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [changes, setChanges] = useState(new Map<string, Draft>())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const editable = fields.filter(f => f.kind !== 'unsupported' && !(row && f.primary))
  useEffect(() => {
    const modal = dialog.current!
    if (modal.showModal) modal.showModal()
    else modal.open = true
    return () => modal.close?.()
  }, [])
  async function submit() {
    setBusy(true)
    setError('')
    try {
      const body: Record<string, unknown> = Object.create(null)
      for (const field of editable) {
        const draft = changes.get(field.name)
        if (row && !draft) continue
        const value = draft ?? initial(field, row)
        if (value.mode !== 'default') body[field.name] = convert(field, value)
      }
      if (row && !Object.keys(body).length) throw new Error('Change a field before saving.')
      await saveRow(row, body as unknown as Changes)
      saved()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save record.')
    } finally { setBusy(false) }
  }
  return <dialog ref={dialog} aria-label={row ? 'Edit record' : 'Create record'}
    className="m-auto max-h-[90dvh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-xl backdrop:bg-slate-900/40"
    onCancel={e => { e.preventDefault(); if (!busy) close() }}>
    <h2 className="mb-4 text-xl font-semibold">{row ? 'Edit' : 'Create'} · {title}</h2>
    <form onSubmit={e => { e.preventDefault(); void submit() }}>
      <fieldset disabled={busy} className="grid gap-4">
        {editable.map(field => {
          const draft = changes.get(field.name) ?? initial(field, row)
          const set = (value: Draft) => setChanges(old => new Map(old).set(field.name, value))
          const change = (text: string) => set({ mode: 'value', text })
          const relation = field.relation
          const numeric = ['number', 'integer', 'decimal'].includes(field.kind)
          const type = numeric ? 'number' : field.kind === 'timestamp' ? 'datetime-local' :
            ['date', 'time'].includes(field.kind) ? field.kind : 'text'
          return <div key={field.name} className="grid gap-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">{field.name}{field.zoned && ' (UTC)'}{field.required && ' *'}</span>
              {(field.nullable || (!row && field.defaulted)) &&
                <select aria-label={field.name + ' mode'} className="rounded border p-1" value={draft.mode}
                  onChange={e => set({ ...draft, mode: e.target.value as Draft['mode'] })}>
                  {!row && field.defaulted && <option value="default">Database default</option>}
                  {field.nullable && <option value="null">Null</option>}
                  <option value="value">Set value</option>
                </select>}
            </div>
            {draft.mode === 'value' && (relation && permissions.includes(relation.permission)
              ? <Lookup relation={relation} name={field.name} value={draft.text} change={change}/>
              : field.kind === 'boolean' ? <input type="checkbox" aria-label={field.name} checked={draft.text === 'true'}
                onChange={e => change(String(e.target.checked))}/>
              : field.kind === 'json' ? <textarea className={control + ' font-mono'} aria-label={field.name} required
                value={draft.text} rows={5} onChange={e => change(e.target.value)}/>
              : <input aria-label={field.name} className={control} type={type} required={field.required || field.kind !== 'string'}
                min={field.minimum} max={field.maximum} maxLength={field.maxLength}
                step={field.kind === 'integer' ? 1 : numeric || type === 'datetime-local' || type === 'time' ? 'any' : undefined}
                value={draft.text} onChange={e => change(e.target.value)}/>)}
            {field.hint && <p className="text-xs text-slate-600">{field.hint}</p>}
          </div>
        })}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={button} onClick={close}>Cancel</button>
          <button className="rounded-md bg-blue-800 px-4 py-2 text-white">{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </fieldset>
    </form>
  </dialog>
}
`
