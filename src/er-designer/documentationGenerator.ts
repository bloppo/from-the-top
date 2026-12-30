import type { Model } from './types'
import { validate } from './validation'

export function dictionary(model: Model) {
  const names = new Map(model.tables.flatMap(t => t.columns.map(c => [c.id, t.name + '.' + c.name] as const)))
  const links = model.relationships.map(link => ({
    link, text: names.get(link.source) + ' → ' + names.get(link.target) + ' (' + link.cardinality + ')',
  }))
  const rows = model.tables.flatMap(table => table.columns.map(column => {
    const related = links.filter(({ link }) => link.source === column.id || link.target === column.id)
    const foreign = related.some(({ link }) => link.target === column.id && link.cardinality !== 'M:N')
    const unique = column.unique || (column.primary && table.columns.filter(c => c.primary).length === 1) ||
      related.some(({ link }) => link.target === column.id && link.cardinality === '1:1')
    const keys = [column.primary && 'PK', foreign && 'FK', unique && 'UQ'].filter(Boolean).join(' ')
    const relationships = related.map(l => l.text).join('; ')
    const values = [column.name, column.dataType, keys, column.nullable ? 'Yes' : 'No', column.defaultValue,
      column.description ?? '', column.businessDefinition ?? '']
    return { table, column, keys, foreign, unique, relationships, values }
  }))
  return { rows, links }
}

export type DictionaryRow = ReturnType<typeof dictionary>['rows'][number]
export const headers = ['Column', 'Type', 'Keys', 'Nullable', 'Default', 'Description', 'Business definition']

export function statistics(model: Model, rows: DictionaryRow[]) {
  const total = model.tables.length + rows.length
  const documented = model.tables.filter(t => t.description?.trim()).length +
    rows.filter(r => r.column.description?.trim() || r.column.businessDefinition?.trim()).length
  return {
    Tables: model.tables.length, Columns: rows.length,
    'Primary keys': model.tables.filter(t => t.columns.some(c => c.primary)).length,
    'Foreign keys': model.relationships.filter(l => l.cardinality !== 'M:N').length,
    Relationships: model.relationships.length,
    Coverage: (total ? Math.round(100 * documented / total) : 0) + '%',
  }
}

const escapeHTML = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const escapeMarkdown = (value: string) => escapeHTML(value).replace(/[\\|*_[\]#~!>]/g, '\\$&')
  .replaceAll(String.fromCharCode(96), '\\' + String.fromCharCode(96)).replace(/\r?\n/g, '<br>')

export function documentation(model: Model, format: 'html' | 'md') {
  const { rows, links } = dictionary(model)
  const html = format === 'html'
  const escape = html ? escapeHTML : escapeMarkdown
  const parts: string[] = []
  function heading(text: string, level = 2) {
    parts.push(html ? '<h' + level + '>' + escape(text) + '</h' + level + '>' : '#'.repeat(level) + ' ' + escape(text))
  }
  function paragraph(text: string) {
    parts.push(html ? '<p>' + escape(text) + '</p>' : escape(text))
  }
  function grid(data: string[][]) {
    if (html) {
      const row = (values: string[], tag: string) => '<tr>' + values.map(v => '<' + tag + '>' + escape(v) + '</' + tag + '>').join('') + '</tr>'
      parts.push('<table><thead>' + row(headers, 'th') + '</thead><tbody>' + data.map(r => row(r, 'td')).join('') + '</tbody></table>')
    } else {
      parts.push([headers, headers.map(() => '---'), ...data].map(values => '| ' + values.map(escape).join(' | ') + ' |').join('\n'))
    }
  }
  heading(model.name, 1)
  paragraph('Version ' + model.revision)
  paragraph(model.description || 'No overview supplied.')
  paragraph(Object.entries(statistics(model, rows)).map(([k,v]) => k + ' ' + v).join(' · '))
  paragraph('PK primary key · FK foreign key · UQ unique. Coverage counts documented tables and columns.')
  heading('Tables')
  for (const table of model.tables) {
    heading(table.name, 3)
    paragraph(table.description || 'No table description.')
    if (table.columns.length) grid(rows.filter(r => r.table === table).map(r => r.values))
    else paragraph('No columns.')
  }
  heading('Relationships')
  if (!links.length) paragraph('No relationships.')
  for (const { link, text } of links) paragraph(text + (link.description ? ' · ' + link.description : ''))
  heading('Validation')
  const { issues } = validate(model)
  if (!issues.length) paragraph('No validation issues.')
  for (const issue of issues) paragraph([issue.severity, issue.table?.name, issue.message].filter(Boolean).join(' · '))
  if (!html) return parts.join('\n\n') + '\n'
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + escape(model.name) +
    '</title><style>body{font:15px/1.5 system-ui;color:#0f172a;padding:2%;overflow-wrap:anywhere}h1,h2,h3{color:#1e40af;break-after:avoid}table{width:100%;border-collapse:collapse;font-size:13px;table-layout:fixed}th,td{border:1px solid #cbd5e1;text-align:left;padding:6px;vertical-align:top}th{background:#dbeafe}tr{break-inside:avoid}p,td{white-space:pre-wrap}@media print{body{padding:0}table{font-size:9pt}}</style></head><body>' +
    parts.join('\n') + '</body></html>'
}
