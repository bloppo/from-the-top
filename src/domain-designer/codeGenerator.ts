import { lineage } from './types'
import type { ClassSpec, GeneratedFile, Model } from './types'
import { generateClass, identifier } from './typeScriptGenerator'
import { validateProject } from './validationEngine'

const config = {
  compilerOptions: {
    target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true,
    types: [], noEmit: true,
  },
  include: ['domain/**/*.ts'],
}

export function generateProject(project: Model, models: Model[]) {
  const report = validateProject(project, models)
  const files: GeneratedFile[] = []
  const name = identifier(project.name, new Set())
  if (report.counts.Error) return { report, name, files }

  const selected = models.filter(m => (m.kind === 'entity' || m.kind === 'valueObject') &&
    lineage(models, m).some(p => p.id === project.id))
  selected.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  const classes = new Map<string, ClassSpec>()
  const used = new Set<string>()
  for (const model of selected) {
    const folder = model.kind === 'valueObject' ? 'value-objects' : model.rootFor ? 'aggregates' : 'entities'
    const fields = models.filter(m => m.kind === 'attribute' && m.parentId === model.id)
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    classes.set(model.id, { model, folder, name: identifier(model.name, used), fields })
  }
  if (!classes.size) return { report, name, files }
  for (const spec of classes.values()) files.push(generateClass(spec, classes))
  files.sort((a, b) => a.path.localeCompare(b.path))
  const readme = [
    '# ' + name + ' domain model', '',
    'Run `tsc -p tsconfig.json` with TypeScript 5 or newer to type-check the generated classes.',
    'No runtime packages are required. Pass named properties in a single constructor argument.',
    'Classes without attributes take no arguments.', '',
    'Aggregate roots appear once in aggregates. Identifiers are readonly.',
    'Value objects are frozen at construction. Referenced entities retain their own mutability.',
    'Integer and Decimal use JavaScript numbers. UUIDs use strings. Defaults apply to omitted inputs.',
    'Business logic, uniqueness and runtime validation belong to the consuming application.', '',
    '## Files', '', ...files.map(f => '- `' + f.path + '`'), '',
  ]
  files.push({ path: 'tsconfig.json', content: JSON.stringify(config, null, 2) + '\n' },
    { path: 'README.md', content: readme.join('\n') })
  return { report, name, files }
}
