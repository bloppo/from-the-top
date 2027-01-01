import { useEffect, useState } from 'react'
import { listDesigns, type LibraryDesign } from './api'
import { panelCount } from './persistence'

export default function SculptureLibrary({ open, busy }: { open: (id: string) => void, busy: boolean }) {
  const [rows, setRows] = useState<LibraryDesign[]>()
  const [query, search] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    listDesigns().then(items => { if (active) setRows(items) })
      .catch(reason => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [])
  if (error) return <p role="alert">{error}</p>
  if (!rows) return <p role="status">Loading sculptures…</p>
  const matches = rows.filter(item => [item.name,item.description,item.configuration.modelType,
    item.configuration.geometryVersion === 2 ? item.configuration.filename : '']
    .some(value => value.toLowerCase().includes(query.trim().toLowerCase())))
  return <>
    <input aria-label="Search sculptures" placeholder="Search names, notes or solids" value={query}
      className="rounded-md border border-slate-300 p-2" onChange={e => search(e.target.value)}/>
    <div className="max-h-[50dvh] overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-blue-200 text-blue-950"><tr>
          {['Name','Model','Panels','Revision','Modified'].map(label => <th key={label} className="p-2">{label}</th>)}
        </tr></thead>
        <tbody>{matches.map(row => <tr className="odd:bg-blue-50 even:bg-blue-100" key={row.id}>
          <td className="max-w-60 break-words p-2"><button className="font-semibold text-blue-800 underline"
            disabled={busy} onClick={() => open(row.id)}>{row.name}</button></td>
          <td className="p-2">{row.configuration.geometryVersion === 2
            ? row.configuration.format + (row.configuration.originalPanels ? ' · Simplified' : '') : row.configuration.modelType}</td>
          <td className="p-2">{row.configuration.geometryVersion === 2
            ? (row.configuration.originalPanels ? row.configuration.originalPanels + ' → ' : '') + row.configuration.panelCount
            : panelCount(row.configuration)}</td><td className="p-2">{row.revision}</td>
          <td className="p-2">{new Date(row.updatedAt).toLocaleString()} · {row.updatedBy}</td>
        </tr>)}</tbody>
      </table>
      {!matches.length && <p className="p-4">{rows.length ? 'No matching sculptures.' : 'No saved sculptures yet.'}</p>}
    </div>
  </>
}
