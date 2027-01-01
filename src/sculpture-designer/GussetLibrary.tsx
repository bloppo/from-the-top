import { useState } from 'react'
import type { GussetSet } from './types'

type Props = {data:GussetSet, selected:string, pick:(id:string) => void, restore:(id:string) => void}
export default function GussetLibrary({data,selected,pick,restore}:Props) {
  const [query,search] = useState('')
  const [mode,choose] = useState('Gussets')
  const [page,go] = useState(0)
  const term = query.trim().toUpperCase()
  const rows = mode === 'Removed' ? data.removed.map(id => ({id,label:'Restore '+id})) :
    mode === 'Patterns' ? data.patterns.map(({code,items}) => ({id:items[0].id,label:code+' × '+items.length+' · '+items[0].geometry.angle.toFixed(2)+'°'})) :
    data.items.filter(g => mode !== 'Issues' || g.error || g.warning).map(g =>
      ({id:g.id,label:g.id+' · '+g.edge.id+(g.error ? ' · Invalid' : g.warning ? ' · Check' : '')}))
  const filtered = rows.filter(r => r.label.toUpperCase().includes(term))
  const current = Math.min(page,Math.max(0,Math.ceil(filtered.length/30)-1))
  return <section className="space-y-2 border-t border-slate-200 pt-3">
    <select aria-label="Gusset inventory" className="w-full rounded border p-1" value={mode} onChange={e => {choose(e.target.value);go(0);search('')}}>
      {['Gussets','Patterns','Issues','Removed'].map(m => <option key={m}>{m}</option>)}
    </select>
    <input className="w-full rounded border p-1" type="search" aria-label="Search gussets" placeholder="Gusset or edge ID"
      value={query} onChange={e => {search(e.target.value);go(0)}}/>
    <div className="flex justify-between text-xs">
      <button disabled={!current} onClick={() => go(current-1)}>Previous</button>{filtered.length} results
      <button disabled={(current+1)*30 >= filtered.length} onClick={() => go(current+1)}>Next</button>
    </div>
    {filtered.slice(current*30,current*30+30).map(({id,label}) =>
      <button className="block w-full rounded p-1 text-left hover:bg-blue-50 aria-pressed:bg-blue-100" key={id}
        aria-pressed={selected === id} onClick={() => mode === 'Removed' ? restore(id) : pick(id)}>{label}</button>)}
  </section>
}
