import { labels, lineage, relations, views } from './types'
import type { Kind, Model, View } from './types'
import { diagramModel } from './diagramModel'

const sections = [
  ['domain', 'Domains'], ['context', 'Bounded contexts'], ['aggregate', 'Aggregates'],
  ['entity', 'Entities'], ['valueObject', 'Value objects'], ['command', 'Commands'],
  ['behavior', 'Behaviors'], ['rule', 'Business rules'], ['event', 'Domain events'],
] as const

const inverse: Partial<Record<Kind, string>> = {
  context: 'Required by', entity: 'Used by', event: 'Produced by', behavior: 'Invoked by', rule: 'Governs',
}

export function documentationModel(project: Model, all: Model[], generatedAt = new Date().toISOString()) {
  const models = all.filter(m => lineage(all, m).some(p => p.id === project.id))
    .sort((a, b) => a.name.localeCompare(b.name))
  const byId = new Map(models.map(m => [m.id, m]))
  const resolve = (item: Model) => (item.links ?? []).flatMap(id => byId.get(id) ?? [])
  const terms = models.filter(m => m.kind !== 'project' && m.kind !== 'attribute' && m.kind !== 'parameter')
  const glossary = terms.map(m => ({ id: m.id, name: m.name, kind: labels[m.kind], description: m.description }))
  const groups = sections.map(([kind, title]) => ({
    kind, title, entries: terms.filter(m => m.kind === kind).map(item => {
      const children = models.filter(m => m.parentId === item.id)
      const fields = children.filter(m => m.kind === 'attribute' || m.kind === 'parameter').map(f => {
        const target = f.typeId ? byId.get(f.typeId) : undefined
        const type = target?.name ?? (f.enumValues?.length ? 'Enum (' + f.enumValues.join(', ') + ')' : f.dataType ?? '')
        const rules = [f.direction, f.identifier && 'Identifier', f.required ? 'Required' : 'Optional',
          f.unique && 'Unique', f.defaultValue && 'Default ' + f.defaultValue].filter(Boolean).join(' · ')
        return { name: f.name, description: f.description, type, target: target?.id, rules }
      })
      const refs: { label: string; id: string; name: string }[] = []
      function ref(label: string, target: Model) {
        if (!refs.some(r => r.id === target.id && r.label === label)) refs.push({ label, id: target.id, name: target.name })
      }
      const parent = byId.get(item.parentId)
      if (parent && parent.kind !== 'project') ref(labels[parent.kind], parent)
      for (const child of children) {
        if (child.kind !== 'attribute' && child.kind !== 'parameter') ref(child.rootFor ? 'Aggregate root' : labels[child.kind], child)
      }
      for (const target of resolve(item)) {
        ref(relations[kind]?.[target.kind] ?? 'Related', target)
        if (kind === 'command') {
          for (const effect of resolve(target)) {
            if (effect.kind === 'event') ref('Possible event', effect)
            if (effect.kind === 'rule') ref('Business rule', effect)
          }
        }
      }
      for (const source of terms) {
        if (source.links?.includes(item.id)) ref(inverse[kind] ?? 'Referenced by', source)
      }
      const details = [item.classification, item.rootFor && 'Aggregate root', item.description,
        item.responsibilities && 'Responsibilities\n' + item.responsibilities].filter((v): v is string => !!v)
      return { id: item.id, name: item.name, details, refs, fields }
    }),
  }))
  const diagrams = (Object.keys(views) as View[]).map(view => ({
    view, title: views[view], ...diagramModel(models, project.id, view),
  }))
  return { project, generatedAt, models, groups, diagrams, glossary }
}

export type Specification = ReturnType<typeof documentationModel>
