import { useMemo, useRef, useState } from 'react'
import { labels } from './types'
import type { Model } from './types'
import { documentationModel } from './documentationModel'
import { exportDocument } from './documentationExport'
import DocumentationNav from './DocumentationNav'
import DocumentationDiagram from './DocumentationDiagram'
import './documentation.css'

export default function Documentation({ project, models }: { project: Model; models: Model[] }) {
  const doc = useMemo(() => documentationModel(project, models), [project, models])
  const article = useRef<HTMLElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function download(format: Parameters<typeof exportDocument>[0]) {
    if (!article.current) return
    setBusy(true)
    setError('')
    try {
      await exportDocument(format, doc, article.current)
    } catch {
      setError('Could not export this document. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return <div className="doc-workspace">
    <div className="doc-actions">
      <strong>Export specification</strong>
      <button onClick={() => window.print()}>Print / PDF</button>
      {(['Word', 'Markdown', 'HTML', 'JSON'] as const).map(format =>
        <button key={format} disabled={busy} onClick={() => download(format)}>{format}</button>)}
      {busy && <span role="status">Preparing file…</span>}
      {error && <span role="alert">{error}</span>}
    </div>
    <DocumentationNav doc={doc} />
    <article ref={article} className="domain-doc" aria-label="Domain specification">
      <header id="doc-overview">
        <small>Domain specification</small>
        <h2>{project.name}</h2>
        <time dateTime={doc.generatedAt}>Generated {new Date(doc.generatedAt).toLocaleString()}</time>
        <p>{project.description}</p>
        <div className="doc-stats">{doc.groups.map(g => <a key={g.kind} href={'#doc-' + g.kind}>
          <b>{g.entries.length}</b> {g.entries.length === 1 ? labels[g.kind] : g.title}
        </a>)}</div>
      </header>
      <section id="doc-glossary"><h2>Glossary</h2>
        {!doc.glossary.length && <p>No definitions yet.</p>}
        {doc.glossary.map(t => <div className="doc-term" key={t.id}>
          <div><a href={'#record-' + t.id}>{t.name}</a><small>{t.kind}</small></div>
          <p>{t.description || 'No description yet.'}</p>
        </div>)}
      </section>
      {doc.groups.map(g => <section key={g.kind} id={'doc-' + g.kind}>
        <h2>{g.title}</h2>
        {!g.entries.length && <p>No records yet.</p>}
        {g.entries.map(m => <div className="doc-entry" key={m.id} id={'record-' + m.id}>
          <h3>{m.name}</h3>
          {m.details.map((detail, i) => <p key={i}>{detail}</p>)}
          <div className="doc-links">{m.refs.map(r => <a href={'#record-' + r.id} key={r.label + r.id}>
            <span>{r.label}</span> {r.name}
          </a>)}</div>
          {!!m.fields.length && <table>
            <thead><tr><th>Field</th><th>Type</th><th>Properties</th></tr></thead>
            <tbody>{m.fields.map(f => <tr key={f.name}>
              <td>{f.name}{f.description && <small>{f.description}</small>}</td>
              <td>{f.target ? <a href={'#record-' + f.target}>{f.type}</a> : f.type}</td>
              <td>{f.rules}</td>
            </tr>)}</tbody>
          </table>}
        </div>)}
      </section>)}
      <section id="doc-diagrams"><h2>Diagrams</h2>
        {doc.diagrams.every(d => !d.items.length) && <p>No diagrams yet.</p>}
        {doc.diagrams.map(d => <DocumentationDiagram key={d.view} diagram={d} />)}
      </section>
    </article>
  </div>
}
