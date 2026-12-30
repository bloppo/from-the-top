import { useState } from 'react'
import { button, input, type Actions, type Model } from './types'
import { dictionary, headers } from './documentationGenerator'
import { csv, download } from './dictionaryExport'
import ModelStatistics from './ModelStatistics'

export default function DataDictionary({ model, actions }: { model: Model, actions: Actions }) {
  const [search, setSearch] = useState('')
  const [tableId, setTableId] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState({ index: 0, direction: 1 })
  const { rows } = dictionary(model)
  const query = search.trim().toLowerCase()
  const visible = rows.filter(row => {
    if (tableId && row.table.id !== tableId) return false
    if (filter === 'Missing' && (row.column.description || row.column.businessDefinition)) return false
    if (filter && filter !== 'Missing' && !row.keys.includes(filter)) return false
    return [row.table.name, row.table.description, ...row.values, row.relationships].join(' ').toLowerCase().includes(query)
  }).map(row => ({ ...row, cells: [row.table.name, ...row.values, row.relationships] }))
    .sort((a,b) => sort.direction * a.cells[sort.index].localeCompare(b.cells[sort.index], undefined, { numeric: true }))

  return <section className="grid min-w-0 gap-4 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">Data dictionary · v{model.revision}</h2>
      <button className={button} disabled={!visible.length} onClick={() => download(model.name + '_dictionary', 'csv', csv(visible))}>Export CSV</button>
    </div>
    <ModelStatistics model={model} rows={rows}/>
    <div className="flex flex-wrap items-center gap-2">
      <input type="search" className={input + ' max-w-sm'} placeholder="Search names, types and definitions" aria-label="Search dictionary"
        value={search} onChange={e => setSearch(e.target.value)}/>
      <select className={input + ' max-w-48'} aria-label="Filter by table" value={tableId} onChange={e => setTableId(e.target.value)}>
        <option value="">All tables</option>
        {model.tables.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <select className={input + ' max-w-48'} aria-label="Filter by key" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All columns</option><option value="PK">Primary keys</option><option value="FK">Foreign keys</option>
        <option value="UQ">Unique</option><option value="Missing">Undocumented</option>
      </select>
      <span className="text-sm text-slate-600" role="status">{visible.length} of {rows.length} columns</span>
    </div>
    <div className="max-h-[52vh] min-w-0 overflow-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-blue-100 text-blue-950"><tr>
          {['Table', ...headers, 'Relationships'].map((label, i) => <th key={label} className="whitespace-nowrap px-3 py-2"
            aria-sort={sort.index !== i ? 'none' : sort.direction > 0 ? 'ascending' : 'descending'}>
            <button onClick={() => setSort({ index: i, direction: sort.index === i ? -sort.direction : 1 })}>
              {label}{sort.index === i && (sort.direction > 0 ? ' ↑' : ' ↓')}
            </button>
          </th>)}
        </tr></thead>
        <tbody>{visible.map(row => <tr className="align-top odd:bg-blue-50 even:bg-sky-50" key={row.column.id}>
          {row.cells.map((text, i) => <td className="max-w-80 whitespace-pre-wrap break-words px-3 py-2" key={i}>
            {actions.update && i < 2 ? <button className="text-left font-medium text-blue-800 underline underline-offset-2"
              aria-label={i ? 'Edit ' + row.table.name + '.' + row.column.name : 'Edit table ' + row.table.name}
              onClick={() => actions.edit(i ? { kind: 'column', table: row.table, column: row.column } : { kind: 'table', table: row.table })}>
              {text}</button> : text || '—'}
          </td>)}
        </tr>)}</tbody>
      </table>
      {!visible.length && <p className="p-6 text-center text-slate-500">No matching columns.</p>}
    </div>
    <p className="text-xs text-slate-600">PK primary key · FK foreign key · UQ unique. CSV includes the filtered rows in the displayed order.</p>
  </section>
}
