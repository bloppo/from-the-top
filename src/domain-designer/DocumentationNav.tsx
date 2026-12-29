import { useState } from 'react'
import type { Specification } from './documentationModel'

export default function DocumentationNav({ doc }: { doc: Specification }) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  function rank(name: string) {
    const text = name.toLowerCase()
    return text === needle ? 0 : text.startsWith(needle) ? 1 : text.includes(needle) ? 2 : 3
  }
  const matches = !needle ? [] : doc.groups.flatMap(group => group.entries.filter(entry =>
    [entry.name, group.title, ...entry.details, ...entry.refs.map(r => r.name),
      ...entry.fields.flatMap(f => [f.name, f.description, f.rules, f.type])].join(' ').toLowerCase().includes(needle))
    .map(entry => ({ ...entry, title: group.title })))
    .sort((a, b) => rank(a.name) - rank(b.name))
  return <nav aria-label="Documentation contents" className="doc-nav">
    <label>Search documentation
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, field or rule" />
    </label>
    {needle ? <>
      <p role="status">{matches.length} {matches.length === 1 ? 'result' : 'results'}</p>
      {matches.map(m => <a key={m.id} href={'#record-' + m.id}>{m.name}<small>{m.title}</small></a>)}
    </> : <>
      <a href="#doc-overview">Project overview</a>
      <a href="#doc-glossary">Glossary</a>
      {doc.groups.map(g => <a key={g.kind} href={'#doc-' + g.kind}>{g.title}<span>{g.entries.length}</span></a>)}
      <a href="#doc-diagrams">Diagrams</a>
    </>}
  </nav>
}
