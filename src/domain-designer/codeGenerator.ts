import { backendConfig, generateBackend, resolveOptions } from './backendGenerator'
import { generateOperation } from './behaviorGenerator'
import { generateHandler } from './handlerGenerator'
import { lineage } from './types'
import type { ClassSpec, GeneratedFile, GenerationOptions, Model } from './types'
import { generateClass, identifier } from './typeScriptGenerator'
import { validateProject } from './validationEngine'

const config = {
  compilerOptions: {
    target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true,
    types: [], noEmit: true,
  },
  include: ['domain/**/*.ts', 'application/**/*.ts'],
}

const folders = {
  entity: 'entities', valueObject: 'value-objects', behavior: 'behaviors',
  command: 'commands', event: 'events', rule: 'rules',
}

const domainOnly: GenerationOptions = {
  behaviors: true, api: false, repositories: false, migrations: false, configuration: false, tests: false,
}

export function generateProject(project: Model, models: Model[], selection = domainOnly) {
  const options = resolveOptions(selection)
  const report = validateProject(project, models)
  const files: GeneratedFile[] = []
  const name = identifier(project.name, new Set())
  if (report.counts.Error) return { report, name, files }

  const selected = models.filter(m => Object.hasOwn(folders, m.kind) &&
    lineage(models, m).some(p => p.id === project.id))
  const classes = new Map<string, ClassSpec>()
  const used = new Set<string>()
  // Allocate Phase 7A names first so new operations cannot rename existing classes.
  const structural = (m: Model) => m.kind === 'entity' || m.kind === 'valueObject'
  selected.sort((a, b) => Number(structural(b)) - Number(structural(a)) ||
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  for (const model of selected) {
    if (!options.behaviors && !structural(model)) continue
    const folder = model.rootFor ? 'aggregates' : folders[model.kind as keyof typeof folders]
    const fields = models.filter(m => (m.kind === 'attribute' || m.kind === 'parameter') && m.parentId === model.id)
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    classes.set(model.id, { model, folder, name: identifier(model.name, used), fields })
  }
  if (!classes.size) return { report, name, files }
  for (const spec of classes.values()) {
    const dependencies = (spec.model.links ?? []).map(id => classes.get(id)!)
      .sort((a, b) => a.name.localeCompare(b.name))
    const linked = { ...spec, dependencies }
    const kind = spec.model.kind
    files.push(structural(spec.model) || kind === 'event'
      ? generateClass(spec, classes) : generateOperation(linked, classes))
    if (kind === 'command' || kind === 'event') files.push(generateHandler(linked, used))
  }
  const backend = options.configuration ? generateBackend(name, classes, options) : undefined
  if (backend) files.push(...backend.files)
  files.sort((a, b) => a.path.localeCompare(b.path))
  const readme = [
    '# ' + name + ' domain model', '',
    ...(backend ? backend.instructions : ['Run `tsc -p tsconfig.json` with TypeScript 5 or newer to type-check the generated classes.',
    'No runtime packages are required.']),
    '', 'Pass named properties in a single constructor argument.',
    'Commands and behavior inputs use input parameters. Named outputs use $Result classes.',
    'Event parameters form one frozen payload. The $event property identifies its type.', '',
    'Aggregate roots appear once in aggregates. Identifiers are readonly.',
    'Value objects are frozen at construction. Referenced entities retain their own mutability.',
    'Integer and Decimal use JavaScript numbers. UUIDs use strings. Defaults apply to omitted inputs.',
    'Business logic, uniqueness and runtime validation belong to the consuming application.', '',
    ...(options.behaviors ? ['## Implementation checklist', '',
    'Handlers, behaviors and rules throw until implemented. Search for TODO to find them.',
    'Supply behavior dependencies to command handlers. Choose execution order and input mappings explicitly.',
    'Implement rule predicates, entity changes, event publication and application responses.', ''] : []),
    '## Files', '', ...files.map(f => '- `' + f.path + '`'), '',
  ]
  files.push({ path: 'tsconfig.json', content: JSON.stringify(backend ? backendConfig : config, null, 2) + '\n' },
    { path: 'README.md', content: readme.join('\n') })
  return { report, name, files }
}
