import { childKinds, relations } from './types'
import type { Finding, Model, ValidationReport } from './types'
import { checkConventions, checkField } from './validationRules'
import type { ReportIssue } from './validationRules'

function hasCycle(start: string, targets: Map<string, Model[]>) {
  const pending = [...(targets.get(start) ?? [])]
  const visited = new Set<string>()
  while (pending.length) {
    const next = pending.pop()!
    if (next.id === start) return true
    if (visited.has(next.id)) continue
    visited.add(next.id)
    pending.push(...(targets.get(next.id) ?? []))
  }
  return false
}

export function validateProject(project: Model, models: Model[]): ValidationReport {
  const children = new Map<string, Model[]>()
  for (const item of models) {
    if (!children.has(item.parentId)) children.set(item.parentId, [])
    children.get(item.parentId)!.push(item)
  }
  const scope = new Map<string, Model>()
  const paths = new Map<string, string>()
  const contexts = new Map<string, string>()
  function visit(item: Model, path: string, context: string) {
    if (scope.has(item.id)) return
    scope.set(item.id, item)
    paths.set(item.id, path)
    contexts.set(item.id, context)
    for (const child of children.get(item.id) ?? []) {
      if (child.kind !== 'project') visit(child, path + ' / ' + child.name, child.kind === 'context' ? child.id : context)
    }
  }
  visit(project, project.name, '')

  const findings: Finding[] = []
  const counts = { Error: 0, Warning: 0, Suggestion: 0 }
  const affected = new Set<string>()
  const targets = new Map<string, Model[]>()
  const used = new Set<string>()
  const reporter = (model: Model): ReportIssue => (severity, message, correction) => {
    findings.push({ model, severity, message, correction, path: paths.get(model.id)! })
    counts[severity]++
    if (severity !== 'Suggestion') affected.add(model.id)
  }

  // Only valid links count as producers, rule usage or dependencies.
  for (const item of scope.values()) {
    const valid: Model[] = []
    const seen = new Set<string>()
    for (const id of item.links ?? []) {
      const target = scope.get(id)
      if (!target || id === item.id || seen.has(id) || !relations[item.kind]?.[target.kind] ||
          (item.kind !== 'context' && item.parentId !== target.parentId)) {
        reporter(item)('Error', 'Invalid relationship to ' + (target?.name ?? 'an unavailable record') + '.',
          item.kind === 'context' ? 'Select another context in this project.' : 'Select a compatible target in this aggregate.')
        continue
      }
      valid.push(target)
      used.add(id)
      seen.add(id)
    }
    targets.set(item.id, valid)
  }

  for (const item of scope.values()) {
    const report = reporter(item)
    const owner = scope.get(item.parentId)
    const members = children.get(item.id) ?? []
    const links = targets.get(item.id)!
    if (owner && !childKinds[owner.kind].includes(item.kind)) {
      report('Error', 'Invalid parent.', 'Recreate this record under a compatible parent.')
    }
    switch (item.kind) {
      case 'aggregate': {
        const entities = members.filter(m => m.kind === 'entity')
        if (!entities.length) report('Warning', 'Aggregate has no entities.', 'Add the first entity to establish the aggregate root.')
        else if (entities.filter(m => m.rootFor === item.id).length !== 1) {
          report('Error', 'Aggregate requires exactly one root.', 'Designate one member entity as the aggregate root.')
        }
        break
      }
      case 'entity':
        if (item.rootFor && item.rootFor !== item.parentId) report('Error', 'Root belongs to another aggregate.', 'Choose a root within this aggregate.')
        if (!members.some(m => m.kind === 'attribute' && m.identifier)) {
          report('Warning', 'Entity has no identifier.', 'Mark an identifying attribute as an identifier.')
        }
        break
      case 'attribute':
      case 'parameter': {
        const type = scope.get(item.typeId ?? '')
        const valid = !!type && (type.kind === 'entity' || type.kind === 'valueObject') &&
          contexts.get(item.id) === contexts.get(type.id)
        if (owner) checkField(item, owner, valid, report)
        break
      }
      case 'command':
        if (!links.length) report('Warning', 'Command invokes no behavior.', 'Link the command to a behavior in this aggregate.')
        break
      case 'behavior':
        if (!links.some(m => m.kind === 'entity')) report('Warning', 'Behavior has no entity.', 'Select the entities this behavior operates on.')
        break
      case 'rule':
        if (!used.has(item.id)) report('Warning', 'Unused business rule.', 'Link the rule from a behavior it governs.')
        break
      case 'event':
        if (!used.has(item.id)) report('Warning', 'Event has no producer.', 'Select this event on a behavior that emits it.')
        break
      case 'context':
        if (hasCycle(item.id, targets)) report('Warning', 'Circular context dependency.', 'Review the Context Map and remove an unnecessary dependency.')
        break
    }
    checkConventions(item, report)
  }
  const rank = { Error: 0, Warning: 1, Suggestion: 2 }
  findings.sort((a, b) => rank[a.severity] - rank[b.severity] || a.path.localeCompare(b.path))
  return { findings, counts, total: scope.size, healthy: scope.size - affected.size }
}
