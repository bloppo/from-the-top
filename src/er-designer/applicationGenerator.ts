import { generateProject as generateDomain } from '../domain-designer/codeGenerator'
import type { Model as DomainRecord } from '../domain-designer/types'
import { mapEntities, type EntityMapping } from './applicationMapping'
import { validateApplication } from './applicationValidation'
import { mappingSource } from './applicationTemplates'
import { mappingTests } from './applicationTestGenerator'
import { checkImports, generateProject, type Project } from './projectGenerator'
import type { Model } from './types'

export type ApplicationOptions = {
  name: string, contextId: string, behaviors: boolean, tests: boolean
}

export type Application = Project & { mappings: EntityMapping[] }

export function generateApplication(records: DomainRecord[], project: DomainRecord, saved: Model | undefined,
  options: ApplicationOptions): Application {
  const result: Application = { files: {}, errors: [], warnings: [], mappings: [] }
  const name = options.name.trim()
  if (!name || name.length > 80 || /[\r\n\0]/.test(name)) {
    result.errors.push('Enter an application name of 1 to 80 characters.')
    return result
  }
  try {
    const { model, scoped, errors, warnings } = validateApplication(records, project, options.contextId, saved)
    result.errors.push(...errors)
    result.warnings.push(...warnings)
    if (errors.length) return result

    const er = generateProject(model, name)
    result.errors.push(...er.errors)
    result.warnings.push(...er.warnings)
    if (er.errors.length) return result

    const domain = generateDomain(project, scoped, {
      behaviors: options.behaviors, configuration: false, api: false, repositories: false,
      frontend: false, frontendTests: false, tailwind: false, tests: false, migrations: false,
    })
    const files = er.files
    for (const file of domain.files) {
      if (file.path.startsWith('domain/') || file.path.startsWith('application/')) files[file.path] = file.content
    }
    const mappings = mapEntities(scoped, model)
    result.mappings = mappings
    for (const mapping of mappings) files['application/mappings/' + mapping.row + '.ts'] = mappingSource(mapping)

    const config = JSON.parse(files['tsconfig.json'])
    config.include.push('domain', 'application')
    const pkg = JSON.parse(files['package.json'])
    pkg.name = 'app-' + (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'generated')
    if (options.tests) {
      config.include.push('tests')
      pkg.scripts.test = 'tsc -p tsconfig.json && node --test build/tests/mappings.test.js'
      files['tests/mappings.test.ts'] = mappingTests(mappings)
    }
    files['package.json'] = JSON.stringify(pkg, null, 2)
    files['tsconfig.json'] = JSON.stringify(config, null, 2)
    const context = scoped.find(r => r.id === options.contextId)
    const stubs = Object.keys(files).filter(path => path.endsWith('.ts') && files[path].includes('// TODO:'))
    const instructions = [
      '## Domain integration', '',
      'See documentation/mappings.json for the source model, column paths and enum choices.',
      'Each application/mappings module converts rows and entities. Supply lookup functions for referenced entities to fromRow.',
      'An optional embedded object with all null columns is treated as absent. Dates use UTC. Decimal values use JavaScript numbers, so review precision for financial data.',
      'Use insertEntity with the matching repository for domain writes. The REST endpoints perform CRUD and check domain enum inputs.',
      ...(options.tests ? ['Run npm test to verify mapping round trips and inserts with mock repositories.'] : []),
      ...(stubs.length ? ['', '## Business logic to implement', '',
        'These generated methods throw until implemented. CRUD does not invoke them. Wire commands, rules and events before relying on business policies.',
        ...stubs.map(path => '- ' + path)] : []),
    ]
    files['README.md'] = '# ' + name + '\n\n' + files['README.md'].replace(/^# .*\n+/, '') + '\n' + instructions.join('\n') + '\n'
    files['documentation/mappings.json'] = JSON.stringify({
      application: name, domain: project.name, context: context?.name ?? null,
      schema: saved ? { name: model.name, revision: model.revision } : { source: 'Derived from domain' },
      mappings, implementationRequired: stubs,
    }, null, 2)
    const included = scoped.filter(r => options.behaviors || !['command','behavior','event','rule','parameter'].includes(r.kind))
    const labels = new Map(included.map(r => [r.id, r.name]))
    files['documentation/domain.json'] = JSON.stringify(included.map(r => ({
      kind: r.kind, name: r.name, description: r.description, parent: labels.get(r.parentId),
      links: r.links?.map(id => labels.get(id)), type: r.dataType, target: labels.get(r.typeId ?? ''),
      direction: r.direction, required: r.required, identifier: r.identifier, enumValues: r.enumValues,
    })), null, 2)
    if (stubs.length) result.warnings.push(stubs.length + ' files contain business logic stubs. See README.md for the implementation checklist.')
    result.warnings = [...new Set(result.warnings)]
    result.errors.push(...checkImports(files))
    if (!result.errors.length) result.files = files
  } catch (reason) {
    result.errors.push(reason instanceof Error ? reason.message : 'Could not generate this application.')
  }
  return result
}
