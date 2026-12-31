import { authenticatedFetch } from '../auth'
import type { Model } from './types'

type Selection = { schema: string, tables: string[] }
type DeploymentTarget = { modelId: string, revision: number, schema: string }
type DeploymentExecution = DeploymentTarget & { confirmation: string, token: string, expiresAt: number }
export type DeploymentReview = { database: string, statements: string[], token: string, expiresAt: number }
export type DeploymentRun = {
  id: string, recordedAt: string, actor: string | null, modelId: string | null, modelName: string | null,
  revision: string | null, database: string, schema: string | null, outcome: 'committed' | 'failed' | 'unknown',
  durationMs: string | null, statementCount: number | null, errorMessage: string | null, hasBaseline: boolean,
}
export type DeploymentRecord = DeploymentRun & { statements: string[] | null }
export type DriftReport = {
  id: string, recordedAt: string,
  changes: { table: string, name?: string, kind: string, change: string, fields?: string[] }[],
}
type Snapshot = { revision: number, label: string, notes: string }

type Payload = Partial<Model> | Selection | Snapshot | DeploymentTarget | DeploymentExecution

export async function request<T>(method: string, id = '', data?: Payload, signal?: AbortSignal): Promise<T> {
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
