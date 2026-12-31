import { lineage, type Model as DomainRecord } from '../domain-designer/types'
import { validateProject } from '../domain-designer/validationEngine'
import { importDomain, projectContexts } from './domainImport'
import { compareSchemas } from './schemaDiff'
import type { Model } from './types'

export function validateApplication(records: DomainRecord[], project: DomainRecord, contextId: string, saved?: Model) {
  const contexts = projectContexts(records, project.id)
  const context = contexts.find(c => c.id === contextId)
  const scoped = records.filter(r => {
    const chain = lineage(records, r)
    return chain.some(p => p.id === project.id) && (!contextId || r.id === project.id ||
      r.id === context?.parentId || chain.some(p => p.id === contextId))
  }).map(r => contextId && r.kind === 'context' ? { ...r, links: [] } : r)
  const imported = importDomain(scoped, project.id, contextId)
  const model = saved ?? imported.model
  const errors = [...imported.errors]
  const warnings = [...imported.warnings]
  if (contextId && !context) errors.push('Choose a context from this project.')
  for (const finding of validateProject(project, scoped).findings) {
    if (finding.severity === 'Suggestion') continue
    const messages = finding.severity === 'Error' ? errors : warnings
    messages.push(finding.path + ' · ' + finding.message)
  }
  if (saved && !errors.length) {
    const comparison = compareSchemas(imported, saved)
    errors.push(...comparison.errors)
    for (const change of comparison.changes) {
      errors.push(change.table + ' · ' + change.kind + ' · ' + change.detail)
    }
  }
  for (const table of model.tables) {
    if (table.columns.some(c => c.name === '__proto__')) errors.push(table.name + ' contains a reserved property name.')
  }
  return { model, scoped, errors: [...new Set(errors)], warnings: [...new Set(warnings)] }
}
