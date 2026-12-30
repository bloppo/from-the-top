import { headers, type DictionaryRow } from './documentationGenerator'

function cell(value: string) {
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function csv(rows: DictionaryRow[]) {
  const data = rows.map(r => [r.table.name, r.table.description ?? '', ...r.values, r.relationships])
  return '\uFEFF' + [['Table', 'Table description', ...headers, 'Relationships'], ...data]
    .map(row => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function download(name: string, format: 'md' | 'html' | 'csv', text: string) {
  const types = { md: 'text/markdown', csv: 'text/csv', html: 'text/html' }
  const link = document.createElement('a')
  link.download = (name.replace(/[^a-z0-9_-]+/gi, '_') || 'model') + '.' + format
  link.href = URL.createObjectURL(new Blob([text], { type: types[format] + ';charset=utf-8' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
