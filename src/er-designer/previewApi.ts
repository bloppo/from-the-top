import { sample, type previewData, type Row } from './previewData'

type Tables = ReturnType<typeof previewData>['tables']

export function createPreviewApi(tables: Tables, current: Tables[number]) {
  const { fields, table, rows, columns, grants } = current
  const keys = fields.filter(f => f.primary)
  const find = (row: Row) => {
    const match = rows.find(r => keys.length && keys.every(k => r[k.name] === row[k.name]))
    if (!match) throw new Error('Record not found.')
    return match
  }
  function checkReferences(row: Row, replacement?: Row) {
    for (const other of tables) {
      for (const field of other.fields) {
        if (!('relation' in field) || field.relation.path !== current.path) continue
        const key = field.relation.key
        if (row[key] != null && row[key] !== replacement?.[key] &&
          other.rows.some(r => r !== row && r[field.name] === row[key])) {
          throw new Error('Record is referenced by ' + other.table.name + '.')
        }
      }
    }
  }
  return {
    fields, title: table.name, columns, grants,
    async listRows(params: URLSearchParams) {
      const filter = params.get('filter')
      const sort = params.get('sort')
      const offset = Number(params.get('offset'))
      const result = rows.filter(row => !filter || String(row[filter]) === params.get('value'))
      if (sort) {
        const direction = params.get('direction') === 'desc' ? -1 : 1
        const kind = fields.find(f => f.name === sort)?.kind
        const numeric = kind && ['integer', 'number', 'decimal'].includes(kind)
        result.sort((a, b) => {
          const left = a[sort], right = b[sort]
          if (left == null || right == null) return direction * (Number(left == null) - Number(right == null))
          if (numeric || kind === 'boolean') return direction * (Number(left) - Number(right))
          if (typeof left !== 'string' || typeof right !== 'string') return 0
          if (kind === 'bigint') return direction * Number(BigInt(left) - BigInt(right))
          return direction * left.localeCompare(right)
        })
      }
      return result.slice(offset, offset + Number(params.get('limit') ?? 25)).map(row => ({ ...row }))
    },
    async lookup(path: string, offset: number) {
      return tables.find(t => t.path === path)!.rows.slice(offset, offset + 100).map(row => ({ ...row }))
    },
    async getRow(row: Row) { return { ...find(row) } },
    async deleteRow(row: Row) {
      const existing = find(row)
      checkReferences(existing)
      rows.splice(rows.indexOf(existing), 1)
    },
    async saveRow(row: Row | null, changes: Row) {
      const existing = row && find(row)
      const next: Row = { ...existing, ...changes }
      if (existing) checkReferences(existing, next)
      for (const field of fields) {
        const name = field.name
        if (!Object.hasOwn(next, name)) next[name] = field.defaulted ? sample(field, current.next) : null
        const value = next[name]
        if (value == null) {
          if (!field.nullable || field.primary) throw new Error(name + ' is required.')
          continue
        }
        if ('relation' in field) {
          const { path, key } = field.relation
          if (!tables.find(t => t.path === path)?.rows.some(r => r[key] === value)) throw new Error('Invalid reference for ' + name)
        }
        if (current.unique.has(name) && rows.some(r => r !== existing && r[name] === value)) {
          throw new Error(name + ' must be unique.')
        }
      }
      if (keys.length && rows.some(r => r !== existing && keys.every(k => r[k.name] === next[k.name]))) {
        throw new Error('Duplicate primary key.')
      }
      if (existing) rows[rows.indexOf(existing)] = next
      else { rows.unshift(next); current.next++ }
      return { ...next }
    },
  }
}
