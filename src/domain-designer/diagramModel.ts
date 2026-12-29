import { lineage, relations } from './types'
import type { Kind, Model, View } from './types'

export const visibleKinds: Record<View, Kind[]> = {
  domain: ['context', 'aggregate', 'entity', 'valueObject'],
  flow: ['aggregate', 'command', 'behavior', 'rule', 'event', 'entity'],
  contexts: ['context'],
}

export function canLink(models: Model[], source: Model, target: Model) {
  if (source.id === target.id || source.links?.includes(target.id) || !relations[source.kind]?.[target.kind]) return false
  if (source.kind !== 'context') return source.parentId === target.parentId
  const project = lineage(models, source).find(m => m.kind === 'project')
  return !!project && lineage(models, target).includes(project)
}

export function diagramModel(models: Model[], project: string, view: View) {
  const items = models.filter(m => visibleKinds[view].includes(m.kind) &&
    lineage(models, m).some(p => p.id === project))
  const byId = new Map(items.map(m => [m.id, m]))
  const edges: { id: string; source: string; target: string; label: string; ownership: boolean }[] = []
  function edge(source: string, target: string, label: string, ownership = false) {
    if (!byId.has(source) || !byId.has(target)) return
    const id = source + '/' + target
    const existing = edges.find(e => e.id === id)
    if (existing) existing.label += ', ' + label
    else edges.push({ id, source, target, label, ownership })
  }
  for (const item of items) {
    if (view === 'domain' || (view === 'flow' && item.kind === 'command')) {
      edge(item.parentId, item.id, item.rootFor ? 'Root' : 'Owns', true)
    }
    for (const id of item.links ?? []) {
      const target = byId.get(id)
      const label = target && relations[item.kind]?.[target.kind]
      if (label && view !== 'domain') edge(item.id, id, label)
    }
  }
  if (view === 'domain') {
    for (const field of models) {
      if (field.kind === 'attribute' && field.typeId) edge(field.parentId, field.typeId, field.name)
    }
  }
  return { items, edges }
}
