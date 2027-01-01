import { useState } from 'react'
import { foldColors } from './assemblyGraph'
import type { AssemblyGraph } from './types'

type Props = {
  graph:AssemblyGraph, selected:string, select:(id:string) => void,
  surfaces:boolean, setSurfaces:(on:boolean) => void, colors:boolean, setColors:(on:boolean) => void
}

export default function AssemblyControls({graph,selected,select,surfaces,setSurfaces,colors,setColors}:Props) {
  const [query,search] = useState('')
  const [kind,filter] = useState('')
  const [group,choose] = useState('')
  const [page,go] = useState(0)
  const term = query.trim().toUpperCase()
  const rows = graph.connections.filter(c => (!kind || c.kind === kind) && (!group || c.group.id === group)
    && (c.edge.id.includes(term) || c.edge.panels.some(p => p.id.includes(term))))
  const field = 'w-full rounded-md border border-slate-300 p-2'
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-3">
    <h2 className="font-semibold">Assembly edges</h2>
    <div className="flex gap-3 text-xs">
      <label><input type="checkbox" checked={surfaces} onChange={e => setSurfaces(e.target.checked)}/> Surfaces</label>
      <label><input type="checkbox" checked={colors} onChange={e => setColors(e.target.checked)}/> Fold colors</label>
    </div>
    <input className={field} type="search" aria-label="Edge or panel ID" placeholder="Edge or panel ID"
      value={query} onChange={e => {search(e.target.value);go(0)}}/>
    <select className={field} aria-label="Fold type" value={kind} onChange={e => {filter(e.target.value);go(0)}}>
      <option value="">All edge types</option>
      {Object.keys(foldColors).map(k => <option key={k}>{k}</option>)}
    </select>
    <select className={field} aria-label="Assembly group" value={group} onChange={e => {choose(e.target.value);go(0)}}>
      <option value="">All groups</option>
      {graph.groups.map(g => <option key={g.id} value={g.id}>{g.id} · {g.panels.length} panels</option>)}
    </select>
    <div className="flex justify-between text-xs">
      <button disabled={!page} onClick={() => go(page-1)}>Previous</button>
      <span>{rows.length} matches</span>
      <button disabled={(page+1)*30 >= rows.length} onClick={() => go(page+1)}>Next</button>
    </div>
    <div>{rows.slice(page*30,page*30+30).map(({edge,kind}) =>
      <button key={edge.id} aria-pressed={selected === edge.id} onClick={() => select(edge.id)}
        className="block w-full rounded-md p-2 text-left hover:bg-blue-50 aria-pressed:bg-blue-100">
        <span style={{color:foldColors[kind]}}>●</span> {edge.id} · {kind}
        <small className="block pl-4">{edge.panels.map(p => p.id).join(' ↔ ')}</small>
      </button>)}</div>
  </aside>
}
