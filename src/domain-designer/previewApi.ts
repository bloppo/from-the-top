import { sampleRecords } from './previewData'
import type { PreviewPayload, PreviewRecord, PreviewResource } from './types'

export function createPreviewApi(resources: PreviewResource[]) {
  const collections = new Map<string, PreviewRecord[]>()
  const roots = new Map(resources.filter(r => r.kind === 'root').map(r => [r.route, r]))
  let nextId = 1

  function collection(route: string) {
    const root = roots.get(route)
    if (!root) throw new Error('Unknown preview collection.')
    const rows = collections.get(route) ?? sampleRecords(root, resources)
    collections.set(route, rows)
    return { root, rows }
  }

  function save(route: string, data: PreviewPayload, id?: string) {
    const { root, rows } = collection(route)
    const previous = rows.find(row => row.id === id)
    if (id && !previous) throw new Error('Record unavailable.')
    for (const field of root.fields) {
      const value = JSON.stringify(data[field.name])
      if (field.required && value === undefined) throw new Error(field.name + ' is required.')
      if (field.identifier && previous && JSON.stringify(previous.data[field.name]) !== value) {
        throw new Error('Identifiers cannot change.')
      }
      if ((field.identifier || field.unique) && value !== undefined &&
          rows.some(row => row.id !== id && JSON.stringify(row.data[field.name]) === value)) {
        throw new Error(field.name + ' must be unique.')
      }
    }
    const saved = { id: id ?? 'preview-' + nextId++, data }
    collections.set(route, [saved, ...rows.filter(row => row.id !== id)])
    return saved
  }

  return {
    async list(route: string, signal: AbortSignal) {
      signal.throwIfAborted()
      return collection(route).rows.slice()
    },
    async create(route: string, data: PreviewPayload) { return save(route, data) },
    async update(route: string, id: string, data: PreviewPayload) { return save(route, data, id) },
    async remove(route: string, id: string) {
      const { rows } = collection(route)
      if (!rows.some(row => row.id === id)) throw new Error('Record unavailable.')
      collections.set(route, rows.filter(row => row.id !== id))
    },
    async execute(route: string, data: PreviewPayload) {
      const command = resources.find(r => r.kind === 'command' && r.route === route)
      if (!command) throw new Error('Unknown preview command.')
      return { simulated: true, command: command.name, data }
    },
  }
}
