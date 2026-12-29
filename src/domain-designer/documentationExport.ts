import type { Specification } from './documentationModel'

function md(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/([\\`*_{}[\]()#+.!|~-])/g, '\\$1').replace(/\r?\n/g, '<br>')
}

export function markdown(doc: Specification) {
  const lines = ['# ' + md(doc.project.name), '', 'Generated ' + doc.generatedAt, '', md(doc.project.description),
    '', '## Overview', ...doc.groups.map(g => '- ' + g.title + ' (' + g.entries.length + ')'), '', '## Glossary']
  const link = (name: string, id: string) => '[' + md(name) + '](#record-' + id + ')'
  for (const t of doc.glossary) lines.push('- ' + link(t.name, t.id) + ' (' + t.kind + ') ' + md(t.description))
  for (const group of doc.groups) {
    lines.push('', '## ' + group.title)
    for (const item of group.entries) {
      lines.push('', '<a id="record-' + item.id + '"></a>', '', '### ' + md(item.name), '', ...item.details.map(md), '')
      for (const ref of item.refs) lines.push('- ' + ref.label + ' ' + link(ref.name, ref.id))
      if (item.fields.length) lines.push('', '| Field | Type | Properties | Description |', '| --- | --- | --- | --- |')
      for (const f of item.fields) {
        lines.push('| ' + [md(f.name), f.target ? link(f.type, f.target) : md(f.type), md(f.rules), md(f.description)].join(' | ') + ' |')
      }
    }
  }
  for (const diagram of doc.diagrams) {
    if (!diagram.items.length) continue
    const names = new Map(diagram.items.map(m => [m.id, m.name]))
    lines.push('', '## ' + diagram.title, '')
    for (const m of diagram.items) lines.push('- ' + link(m.name, m.id))
    for (const e of diagram.edges) lines.push('- ' + link(names.get(e.source)!, e.source) + ' → ' + md(e.label) + ' → ' + link(names.get(e.target)!, e.target))
  }
  return lines.join('\n')
}

export function standalone(article: HTMLElement, css: string) {
  const title = document.createElement('title')
  title.textContent = article.querySelector('h2')?.textContent ?? 'Domain specification'
  const toc = document.createElement('nav')
  toc.className = 'doc-nav'
  for (const section of article.querySelectorAll('header, section')) {
    const a = document.createElement('a')
    a.href = '#' + section.id
    a.textContent = section.querySelector('h2')?.textContent ?? ''
    toc.append(a)
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    title.outerHTML + '<style>' + css + '@media print{.doc-nav{display:none}.doc-workspace{display:block}}</style></head>' +
    '<body><div class="doc-workspace">' + toc.outerHTML + article.outerHTML + '</div></body></html>'
}

export async function exportDocument(format: 'Word' | 'Markdown' | 'HTML' | 'JSON', doc: Specification, article: HTMLElement) {
  let blob: Blob
  if (format === 'Word') {
    const { word } = await import('./documentationWord')
    blob = await word(doc, article)
  } else if (format === 'HTML') {
    const { default: css } = await import('./documentation.css?inline')
    blob = new Blob([standalone(article, css)], { type: 'text/html;charset=utf-8' })
  } else if (format === 'Markdown') {
    blob = new Blob([markdown(doc)], { type: 'text/markdown;charset=utf-8' })
  } else {
    const { generatedAt, project, models } = doc
    blob = new Blob([JSON.stringify({ generatedAt, projectId: project.id, models }, null, 2)], { type: 'application/json' })
  }
  const a = document.createElement('a')
  const ext = { Word: 'docx', HTML: 'html', Markdown: 'md', JSON: 'json' }[format]
  a.download = doc.project.name.replace(/[^a-z0-9_-]+/gi, '-') + '-specification.' + ext
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
