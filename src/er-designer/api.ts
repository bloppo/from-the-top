import { authenticatedFetch } from '../auth'
import type { Model } from './types'

type Selection = { schema: string, tables: string[] }
type Snapshot = { revision: number, label: string, notes: string }

export async function request<T>(method: string, id = '', data?: Partial<Model> | Selection | Snapshot, signal?: AbortSignal): Promise<T> {
  const result = await authenticatedFetch('/api/er-designer' + (id ? '/' + id : ''), {
    method, signal, cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!result.ok) {
    const body = await result.json().catch(() => null)
    throw new Error(body?.error || 'Could not access ER Designer.')
  }
  return result.status === 204 ? null as T : result.json()
}
