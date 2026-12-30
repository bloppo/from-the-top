import type { ApiSpec } from './apiGenerator'

export function clientConfig({ routes, table }: ApiSpec) {
  const route = (method: string) => routes.find(r => r.method === method)
  const list = route('findAll')!
  const item = route('findById')
  const grants = Object.fromEntries(['findAll', 'create', 'update', 'delete'].map(method => [method, route(method)?.permission ?? null]))
  const names = table.columns.map(c => c.name)
  return { names, grants, list, item }
}

export function clientSource(spec: ApiSpec) {
  const { repository, table } = spec
  const name = repository.typeName
  const { names, grants, list, item } = clientConfig(spec)
  return `import type { ${name}Row, Create${name}, Update${name} } from './${name}.types.js'

export type Row = ${name}Row
export type Changes = Create${name} | Update${name}
export const title = ${JSON.stringify(table.name)}
export const columns: (keyof Row & string)[] = ${JSON.stringify(names)}
export const grants: Record<'findAll' | 'create' | 'update' | 'delete', string | null> = ${JSON.stringify(grants, null, 2)}
const collection = ${JSON.stringify(list.path)}
const itemPath: string = ${JSON.stringify(item?.path ?? '')}
const keyFields: (keyof Row & string)[] = ${JSON.stringify(item?.params.map(p => p.column.name) ?? [])}

export function recordPath(row: Row) {
  if (!itemPath || !keyFields.length) throw new Error('Missing item route.')
  let index = 0
  return itemPath.replace(/:[a-zA-Z0-9]+/g, () => {
    const value = row[keyFields[index++]!]
    if (value == null || ['', '.', '..'].includes(String(value))) throw new Error('Invalid record key.')
    return encodeURIComponent(String(value))
  })
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: 'same-origin', cache: 'no-store' })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(typeof data?.error === 'string' ? data.error : 'Request failed (' + response.status + ').')
  }
  return response.status === 204 ? undefined as T : response.json()
}

export function listRows(params: URLSearchParams, signal: AbortSignal) {
  return request<Row[]>(collection + '?' + params, { signal })
}

export function lookup(path: string, offset: number, signal: AbortSignal) {
  return request<Record<string, unknown>[]>(path + '?limit=100&offset=' + offset, { signal })
}

export function getRow(row: Row) {
  return request<Row>(recordPath(row), {})
}

export function saveRow(row: Row | null, changes: Changes) {
  if (!(row ? grants.update : grants.create)) throw new Error('Write operation unavailable.')
  return request<Row>(row ? recordPath(row) : collection, {
    method: row ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
}

export function deleteRow(row: Row) {
  if (!grants.delete) throw new Error('Delete unavailable.')
  return request<void>(recordPath(row), { method: 'DELETE' })
}
`
}
