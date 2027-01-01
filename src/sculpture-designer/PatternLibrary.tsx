import { useState } from 'react'
import type { FlatPanel, PanelPattern } from './types'

type Props = { openExport?:(id:string) => void,
  patterns: PanelPattern[], panels: FlatPanel[], byPanel: Map<string,PanelPattern>,
  panel: FlatPanel, pattern: PanelPattern, library: boolean, select: (id:string) => void
}

export default function PatternLibrary({patterns,panels,byPanel,panel,pattern,library,select,openExport}: Props) {
  const [query,search] = useState('')
  const [page,setPage] = useState(0)
  const term = query.trim().toUpperCase()
  const rows = library ? patterns.filter(p => p.code.includes(term) || p.panels.some(x => x.id.includes(term)))
    : panels.filter(p => p.id.includes(term) || byPanel.get(p.id)?.code.includes(term))
  const size = 30
  return <section>
    <h2 className="font-semibold">{library ? 'Patterns' : 'Panels'}</h2>
    {openExport && <button className="mt-2 rounded-md bg-blue-100 px-2 py-1 text-blue-900" onClick={() => openExport(panel.id)}>
      Export {library ? pattern.code : panel.id}
    </button>}
    <input type="search" aria-label="Search panels or patterns" placeholder="Panel or pattern ID"
      className="my-2 w-full rounded-md border border-slate-300 p-2" value={query}
      onChange={e => {search(e.target.value); setPage(0)}}/>
    {!rows.length && <p>No matches</p>}
    {rows.length > size && <div className="mb-2 flex justify-between text-blue-800">
      <button disabled={!page} onClick={() => setPage(page-1)}>Previous</button>
      {page+1} / {Math.ceil(rows.length/size)}
      <button disabled={(page+1)*size >= rows.length} onClick={() => setPage(page+1)}>Next</button>
    </div>}
    {rows.slice(page*size,(page+1)*size).map(row => {
      const grouped = 'representative' in row
      const p = grouped ? row.representative : row
      const f = p.fabrication
      const box = f ?? p
      const active = grouped ? row === pattern : panel === p
      return <button key={p.id} aria-pressed={active} onClick={() => select(p.id)}
        className="flex w-full items-center gap-2 rounded-md p-2 text-left hover:bg-blue-50 aria-pressed:bg-blue-100">
        <svg aria-hidden="true" className="h-10 w-10 shrink-0" viewBox={`0 0 ${box.width} ${box.height}`}>
          <polygon points={(f?.outline ?? p.vertices).map(v => (v.x-(f?.minX ?? 0))+','+(box.height+(f?.minY ?? 0)-v.y)).join(' ')}
            fill="#93c5fd" stroke="#1e40af" vectorEffect="non-scaling-stroke"/>
        </svg>
        <span>{grouped ? row.code+' × '+row.panels.length : p.id+' · '+byPanel.get(p.id)?.code}
          <small className="block">{box.width.toFixed(2)} × {box.height.toFixed(2)} mm</small>
          {f?.tabs.some(t => t?.bend) && <small className="block text-blue-800">Bend adjusted</small>}
          {f && <small className={f.invalid ? 'block text-red-800' : 'block'}>{f.count} tabs · {f.invalid} invalid</small>}
          {grouped && <small className="block">{(p.area+(f?.tabArea ?? 0)).toFixed(2)} mm² each</small>}
        </span>
      </button>
    })}
  </section>
}
