import { authenticatedFetch } from '../auth'
import type { Draft, Editor, Model } from './types'

const path = '/api/domain-designer'

async function request(url: string, options: RequestInit) {
  const response = await authenticatedFetch(url, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || (response.status === 403 ? 'Permission denied.' : 'Unable to reach Domain Designer.'))
  }
  return response
}

export async function loadModels(signal: AbortSignal): Promise<Model[]> {
  const response = await request(path, { signal, cache: 'no-store' })
  return response.json()
}

export async function saveModel(editor: Editor, draft: Draft): Promise<Model | null> {
  const url = editor.action === 'create' ? path : path + '/' + editor.model.id
  if (editor.action === 'delete') {
    await request(url, { method: 'DELETE' })
    return null
  }
  const body = editor.action === 'create'
    ? { ...draft, kind: editor.kind, parentId: editor.parent?.id ?? '' }
    : draft
  const response = await request(url, {
    method: editor.action === 'create' ? 'POST' : 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return response.json()
}
