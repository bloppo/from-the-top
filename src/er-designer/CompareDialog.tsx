import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { request } from './api'
import { button, input, type Baseline, type CatalogEntry, type Model, type SourceTable } from './types'
import { parseSQL, fromMetadata } from './sqlParser'
import { compareSchemas, type Comparison } from './schemaDiff'
import { generateMigration } from './migrationGenerator'
import SchemaDiffPanel from './SchemaDiffPanel'
import MigrationPreview from './MigrationPreview'

type Props = { models: Model[], target: Model, canImport: boolean, close: () => void }

export default function CompareDialog({ models, target, canImport, close }: Props) {
  const others = models.filter(m => m.id !== target.id)
  const [mode, setMode] = useState(others.length ? 'model' : 'sql')
  const [id, setId] = useState(others[0]?.id ?? '')
  const [script, setScript] = useState('')
  const [catalog, setCatalog] = useState<CatalogEntry[]>([])
  const [schema, setSchema] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [diff, setDiff] = useState<Comparison | null>(null)
  const [selected, setSelected] = useState(new Set<number>())
  const [preview, setPreview] = useState(false)
  const source = others.find(m => m.id === id)
  const label = mode === 'model' ? source?.name : mode === 'sql' ? 'SQL script' : schema
  const sql = diff && generateMigration(diff, selected)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to compare schemas.')
    } finally { setBusy(false) }
  }

  async function loadCatalog() {
    const rows = await request<CatalogEntry[]>('GET', 'import/catalog')
    setCatalog(rows)
    setSchema(rows[0]?.schema ?? '')
    if (!rows.length) setError('No accessible schemas.')
  }

  async function compare() {
    let base: Baseline
    if (mode === 'model' && source) {
      base = { model: source, warnings: [], errors: [] }
    } else if (mode === 'live' && canImport) {
      const tables = catalog.filter(t => t.schema === schema).map(t => t.name)
      if (tables.length > 200) throw new Error('Use a schema with at most 200 visible tables.')
      const rows = await request<SourceTable[]>('POST', 'import/preview', { schema, tables })
      base = { ...fromMetadata(rows.map(t => ({ ...t, schema }))), schema }
    } else if (mode === 'sql') {
      base = parseSQL(script)
      const schemas = new Set(base.source?.map(t => t.schema))
      if (schemas.size > 1) throw new Error('Use one schema and consistent schema qualifiers.')
      base.schema = base.source?.[0]?.schema
    } else return
    setSelected(new Set())
    setDiff(compareSchemas(base, target))
  }

  if (preview && sql) return <MigrationPreview name={target.name} sql={sql} close={() => setPreview(false)}/>
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
      <DialogTitle>Compare schemas</DialogTitle>
      <DialogDescription>{diff ? label + ' → ' + target.name : 'Choose the current schema. The desired schema is ' + target.name + '.'}</DialogDescription>
      {diff ? <>
        <p className="text-sm">Risky changes require selection. Review possible renames and dependencies before using partial SQL.</p>
        <SchemaDiffPanel diff={diff} selected={selected} toggle={i => {
          const next = new Set(selected)
          if (next.has(i)) next.delete(i)
          else next.add(i)
          setSelected(next)
        }}/>
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 bg-white py-2">
          <button className={button} onClick={() => setDiff(null)}>Back</button>
          <button className={button} disabled={!sql} onClick={() => setPreview(true)}>Preview migration</button>
        </div>
      </> : <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm">
        <label>Compare from<select className={input} value={mode} onChange={e => {
          setError('')
          setMode(e.target.value)
          if (e.target.value === 'live') void run(loadCatalog)
        }}>
          <option value="model" disabled={!others.length}>Saved model</option>
          <option value="sql">SQL script</option>
          {canImport && <option value="live">Live PostgreSQL</option>}
        </select></label>
        {mode === 'model' && <label>Saved model<select className={input} value={id} onChange={e => setId(e.target.value)}>
          {others.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select></label>}
        {mode === 'sql' && <>
          <label>SQL file<input className={input} type="file" accept=".sql" onChange={e => {
            const file = e.target.files?.[0]
            if (!file) return
            setScript('')
            void run(async () => {
              if (file.size > 250000) throw new Error('Select a SQL file up to 250 KB.')
              setScript(await file.text())
            })
          }}/></label>
          <label>PostgreSQL DDL<textarea className={input + ' h-48 font-mono'} value={script} onChange={e => setScript(e.target.value)}/></label>
        </>}
        {mode === 'live' && <label>Schema<select className={input} value={schema} onChange={e => setSchema(e.target.value)}>
          {[...new Set(catalog.map(t => t.schema))].map(s => <option key={s}>{s}</option>)}
        </select>Compares all visible tables. Stored default expressions and rows are excluded.</label>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className={button} onClick={close}>Cancel</button>
          <button className={button} disabled={mode === 'sql' ? !script.trim() : mode === 'live' ? !schema : !source}
            onClick={() => void run(compare)}>{busy ? 'Loading…' : 'Show differences'}</button>
        </div>
      </fieldset>}
    </DialogContent>
  </Dialog>
}
