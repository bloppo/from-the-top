import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { request } from './api'
import { arrange } from './erLayout'
import { fromMetadata, parseSQL } from './sqlParser'
import { button, input, type CatalogEntry, type ImportResult, type Model, type SourceTable } from './types'
import ImportPreview from './ImportPreview'

type Props = { close: () => void, saved: (model: Model) => void }

export default function ImportDialog({ close, saved }: Props) {
  const [name, setName] = useState('')
  const [sql, setSql] = useState('')
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null)
  const [schema, setSchema] = useState('')
  const [tables, setTables] = useState<string[]>([])
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const names = catalog?.filter(t => t.schema === schema).map(t => t.name) ?? []

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Import failed.')
    } finally { setBusy(false) }
  }
  async function load() {
    const entries = await request<CatalogEntry[]>('GET', 'import/catalog')
    setCatalog(entries)
    setSchema(entries[0]?.schema ?? '')
    setTables([])
  }
  async function preview() {
    if (!catalog) return setResult(parseSQL(sql))
    const rows = await request<SourceTable[]>('POST', 'import/preview', { schema, tables })
    setResult(fromMetadata(rows.map(row => ({ ...row, schema }))))
  }
  async function save() {
    if (!result || result.errors.length || !name.trim()) return
    const diagram = arrange(result.model)
    saved(await request<Model>('POST', 'import', { name: name.trim(), tables: diagram.tables, relationships: diagram.relationships }))
  }

  return <Dialog open onOpenChange={open => { if (!busy && !open) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogTitle>{result ? 'Import preview' : 'Import SQL'}</DialogTitle>
      <DialogDescription>Creates a shared diagram. Scripts are parsed locally and never executed. Review names and defaults before sharing.</DialogDescription>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm">
        <label>New model name<input className={input} maxLength={80} value={name} onChange={e => setName(e.target.value)}/></label>
        {result ? <ImportPreview result={result}/> : <>
          <div className="flex gap-2">
            <button className={button} aria-pressed={!catalog} onClick={() => { setCatalog(null); setError('') }}>SQL file or text</button>
            <button className={button} aria-pressed={!!catalog} onClick={() => void run(load)}>{catalog ? 'Refresh catalog' : 'PostgreSQL'}</button>
          </div>
          {catalog ? <>
            <label>Schema<select className={input} value={schema} onChange={e => { setSchema(e.target.value); setTables([]) }}>
              {[...new Set(catalog.map(t => t.schema))].map(s => <option key={s}>{s}</option>)}
            </select></label>
            {!names.length ? <p>No accessible tables.</p> : <>
              <label><input type="checkbox" checked={tables.length === names.length}
                onChange={e => setTables(e.target.checked ? names : [])}/> Select all ({names.length})</label>
              <div className="grid max-h-56 gap-2 overflow-auto rounded-md border p-3">
                {names.map(t => <label key={t}><input type="checkbox" checked={tables.includes(t)}
                  onChange={e => setTables(e.target.checked ? [...tables, t] : tables.filter(v => v !== t))}/> {t}</label>)}
              </div>
              <p>Only table and column metadata is read. Stored default expressions and row data are excluded.</p>
            </>}
          </> : <>
            <label>SQL file<input className={input} type="file" accept=".sql" onChange={e => {
              const file = e.target.files?.[0]
              if (!file) return
              setSql('')
              void run(async () => {
                if (file.size > 250000) throw new Error('Select a SQL file under 250 KB.')
                setSql(await file.text())
              })
            }}/></label>
            <label>PostgreSQL DDL<textarea className={input + ' h-52 font-mono'} value={sql}
              placeholder="CREATE TABLE …" onChange={e => setSql(e.target.value)}/></label>
          </>}
        </>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {busy && <span role="status">Working…</span>}
          <button className={button} onClick={close}>Cancel</button>
          {result ? <>
            <button className={button} onClick={() => { setResult(null); setError('') }}>Back</button>
            <button className={button} disabled={!name.trim() || !!result.errors.length} onClick={() => void run(save)}>Import model</button>
          </> : <button className={button} disabled={catalog ? !tables.length : !sql.trim()} onClick={() => void run(preview)}>Preview</button>}
        </div>
      </fieldset>
    </DialogContent>
  </Dialog>
}
