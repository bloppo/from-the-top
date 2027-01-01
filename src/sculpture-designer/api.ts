import { restore } from './persistence'
import { authenticatedFetch } from '../auth'
import type { Configuration, SavedDesign } from './types'

async function request<T>(suffix: string, method = 'GET', body?: object): Promise<T> {
  const response = await authenticatedFetch('/api/sculptures' + suffix, {
    method, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) {
    if (response.status === 413) throw new Error('The sculpture exceeds the saved design size limit.')
    const data = await response.json().catch(() => null)
    throw new Error(data?.error || 'Could not reach the sculpture library.')
  }
  return response.status === 204 ? undefined as T : response.json()
}

type Draft = { name: string, description: string, configuration: Configuration }

export type LibraryDesign = Omit<SavedDesign,'configuration'> & { configuration:
  Extract<Configuration, {geometryVersion:1}> |
  {geometryVersion:2, modelType:'Imported', filename:string, format:string, panelCount:number, originalPanels?:number} }
export const listDesigns = () => request<LibraryDesign[]>('?summary=1')
export async function openDesign(id:string) {
  const design = await request<SavedDesign>('/'+id)
  restore(design.configuration)
  return design
}
export const saveDesign = (draft: Draft, current?: SavedDesign) => current
  ? request<SavedDesign>('/' + current.id, 'PUT', { ...draft, revision: current.revision })
  : request<SavedDesign>('', 'POST', draft)
export const renameDesign = (design: SavedDesign, name: string) =>
  request<SavedDesign>('/' + design.id, 'PATCH', { name, revision: design.revision })
export const duplicateDesign = (design: SavedDesign, name: string) =>
  request<SavedDesign>('/' + design.id + '/duplicate', 'POST', { name, revision: design.revision })
export const deleteDesign = (design: SavedDesign) =>
  request<void>('/' + design.id, 'DELETE', { revision: design.revision, confirmed: true })
