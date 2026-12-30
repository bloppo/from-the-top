import { generateFrontend } from './frontendGenerator'
import { backendConfig, generateBackend, resolveOptions, resourcesFor } from './backendGenerator'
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
  frontend: false, tailwind: false, frontendTests: false,
  behaviors: true, api: false, repositories: false, migrations: false, configuration: false, tests: false,
}

const structural = (m: Model) => m.kind === 'entity' || m.kind === 'valueObject'

function projectClasses(project: Model, models: Model[], behaviors: boolean) {
  const selected = models.filter(m => Object.hasOwn(folders, m.kind) &&
    lineage(models, m).some(p => p.id === project.id))
  const classes = new Map<string, ClassSpec>()
  const used = new Set<string>()
  // Allocate Phase 7A names first so new operations cannot rename existing classes.
  selected.sort((a, b) => Number(structural(b)) - Number(structural(a)) ||
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  for (const model of selected) {
    if (!behaviors && !structural(model)) continue
    const folder = model.rootFor ? 'aggregates' : folders[model.kind as keyof typeof folders]
    const fields = models.filter(m => (m.kind === 'attribute' || m.kind === 'parameter') && m.parentId === model.id)
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    classes.set(model.id, { model, folder, name: identifier(model.name, used), fields })
  }
  return classes
}

export function previewProject(project: Model, models: Model[]) {
  const report = validateProject(project, models)
  const resources = report.counts.Error ? [] : resourcesFor(identifier(project.name, new Set()), projectClasses(project, models, true))
  return { report, resources }
}

export function generateProject(project: Model, models: Model[], selection = domainOnly) {
  const options = resolveOptions(selection)
  const report = validateProject(project, models)
  const files: GeneratedFile[] = []
  const name = identifier(project.name, new Set())
  if (report.counts.Error) return { report, name, files }

  const classes = projectClasses(project, models, options.behaviors)
  if (!classes.size) return { report, name, files }
  const used = new Set([...classes.values()].map(spec => spec.name.toLowerCase()))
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
  if (backend) {
    files.push(...backend.files)
    if (options.frontend) {
      files.push(...generateFrontend(project.name, backend.resources, options))
      backend.instructions.push('', '## React frontend', '',
        'In frontend/ run `npm install`, then `npm run dev`. Use `npm run build` for production.',
        'Vite proxies /api to http://127.0.0.1:3000. Set API_TARGET to change the backend URL.',
        'Serve the built frontend and /api on the same origin. Configure backend authorization first.',
        'Search covers the first 100 records returned by each list endpoint.',
        ...(options.frontendTests ? ['Run `npm test` inside frontend/ for mocked UI tests.'] : []))
    }
  }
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
