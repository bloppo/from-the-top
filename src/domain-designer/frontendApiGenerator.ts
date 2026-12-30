import type { GeneratedFile } from './types'

export function frontendApi(): GeneratedFile {
  return { path: 'frontend/src/services/api.ts', content: /* language=TEXT */ `export type Payload = Record<string, unknown>
export type Snapshot = { id: string; data: Payload }

const messages: Record<number, string> = {
  400: 'Check the submitted fields and try again.',
  401: 'Authentication required. Configure the backend authorization provider and sign in.',
  403: 'You do not have permission for this action.',
  404: 'Record unavailable. Refresh the list.',
  409: 'A unique value is already in use.',
  501: 'This command has no implementation yet.',
}

async function request<T>(route: string, method: string, data?: Payload, signal?: AbortSignal): Promise<T> {
  const response = await fetch(route, {
    method, signal, credentials: 'same-origin',
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!response.ok) throw new Error(messages[response.status] ?? 'Request failed (' + response.status + ').')
  if (response.status === 204) return undefined as T
  return response.json()
}

export const api = {
  list: (route: string, signal: AbortSignal) => request<Snapshot[]>(route, 'GET', undefined, signal),
  create: (route: string, body: Payload) => request<Snapshot>(route, 'POST', body),
  update: (route: string, id: string, body: Payload) => request<Snapshot>(route + '/' + encodeURIComponent(id), 'PUT', body),
  remove: (route: string, id: string) => request<void>(route + '/' + encodeURIComponent(id), 'DELETE'),
  execute: (route: string, body: Payload) => request<unknown>(route, 'POST', body),
}
` }
}
