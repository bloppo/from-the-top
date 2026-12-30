import type { Model as DomainRecord } from '../domain-designer/types'
import { describe, mapColumn, nestedName } from './domainMapping'
import { arrange } from './erLayout'
import { validate } from './validation'
import type { Column, ImportResult, Model, Table } from './types'

export function projectContexts(records: DomainRecord[], projectId: string) {
  const domains = new Set(records.filter(r => r.kind === 'domain' && r.parentId === projectId).map(r => r.id))
  return records.filter(r => r.kind === 'context' && domains.has(r.parentId))
}

export function importDomain(records: DomainRecord[], projectId: string, contextId = ''): ImportResult {
  const project = records.find(r => r.kind === 'project' && r.id === projectId)
  const contexts = projectContexts(records, projectId).filter(c => !contextId || c.id === contextId)
  const contextIds = new Set(contexts.map(c => c.id))
  const aggregates = new Map(records.filter(r => r.kind === 'aggregate' && contextIds.has(r.parentId))
    .map(r => [r.id, r.parentId]))
  const entities = records.filter(r => r.kind === 'entity' && aggregates.has(r.parentId))
  const values = new Map(records.filter(r => r.kind === 'valueObject' && contextIds.has(r.parentId)).map(r => [r.id, r]))
  const attributes = new Map<string, DomainRecord[]>()
  for (const field of records) {
    if (field.kind !== 'attribute') continue
    const fields = attributes.get(field.parentId) ?? []
    fields.push(field)
    attributes.set(field.parentId, fields)
  }
  const errors: string[] = [], warnings: string[] = []
  const scope = contextId ? contexts[0] : project
  const model: Model = { name: scope?.name ?? '', id: '', revision: 0, tables: [], relationships: [],
    description: describe(scope?.description ?? '', 'Model', warnings) }
  const result = { model, errors, warnings }
  if (!project || !entities.length) {
    errors.push('No entities in this selection. Add an entity with an identifier in Domain Designer or choose another selection.')
    return result
  }

  // Resolve identifiers first so references work in either direction, including self references.
  const targets = new Map<string, { table: Table, key: Column, context: string }>()
  let serial = 0
  const id = () => 'd' + ++serial
  for (const entity of entities) {
    const keys = attributes.get(entity.id)?.filter(f => f.identifier) ?? []
    if (keys.length !== 1 || keys[0].dataType === 'Custom') {
      errors.push(entity.name + ' needs exactly one scalar identifier in Domain Designer.')
      continue
    }
    try {
      const field = keys[0]
      const key = mapColumn(field, id(), field.name, false, field.description, warnings)
      const table = { id: id(), name: entity.name, description: describe(entity.description, entity.name, warnings),
        columns: [key], x: 0, y: 0 }
      targets.set(entity.id, { table, key, context: aggregates.get(entity.parentId)! })
      model.tables.push(table)
    } catch (reason) {
      errors.push(reason instanceof Error ? reason.message : 'Unable to map ' + entity.name)
    }
  }

  // Bound nested expansion even if a short chain of value objects branches repeatedly.
  let budget = 2000
  for (const [entityId, { table, context }] of targets) {
    function expand(owner: string, prefix: string, optional: boolean, path: string[], docs: string[]) {
      for (const field of attributes.get(owner) ?? []) {
        if (field.identifier) continue
        if (--budget < 0) throw new Error('Model is too large. Select a smaller bounded context.')
        const name = nestedName(prefix, field.name)
        const label = table.name + '.' + name
        const nullable = optional || !field.required
        const descriptions = [...docs, field.description].filter(Boolean)
        const description = descriptions.join(' / ')
        if (field.dataType !== 'Custom') {
          table.columns.push(mapColumn(field, id(), name, nullable, description, warnings))
          continue
        }
        const typeId = field.typeId ?? ''
        const value = values.get(typeId)
        const target = targets.get(typeId)
        if (value && value.parentId === context) {
          if (path.includes(typeId)) throw new Error('Circular value object at ' + label + '.')
          if (!attributes.get(typeId)?.length) throw new Error(label + ' references an empty value object.')
          if (field.unique) warnings.push(label + ' requires a separate multi-column unique constraint.')
          expand(typeId, name, nullable, [...path, typeId], descriptions)
        } else if (target && target.context === context) {
          const keyName = /(?:Id|ID|_id|^id)$/.test(name) ? name : name + 'Id'
          const column = mapColumn(field, id(), keyName, nullable, description, warnings, target.key)
          table.columns.push(column)
          model.relationships.push({ id: id(), source: target.key.id, target: column.id,
            cardinality: column.unique ? '1:1' : '1:N', description: column.description })
        } else throw new Error(label + ' has a missing or incompatible reference in this context.')
      }
    }
    try { expand(entityId, '', false, [], []) } catch (reason) {
      errors.push(reason instanceof Error ? reason.message : 'Unable to map ' + table.name)
      if (budget < 0) return result
    }
  }
  if (errors.length) return result
  for (const issue of validate(model).issues) {
    const list = issue.severity === 'Error' ? errors : warnings
    list.push([issue.table?.name, issue.message].filter(Boolean).join(' · '))
  }
  if (!errors.length) {
    const { relationships, description } = model
    const tooLarge = () => new Blob([JSON.stringify({ tables: model.tables, relationships, description })]).size > 90000
    try {
      if (!tooLarge()) model.tables = arrange(model).tables
      if (tooLarge() || model.tables.some(t => Math.abs(t.x) > 100000 || Math.abs(t.y) > 100000)) {
        errors.push('Diagram exceeds the size or layout limit. Select a smaller bounded context.')
      }
    } catch {
      errors.push('Unable to arrange the diagram. Try a smaller bounded context.')
    }
  }
  return result
}
