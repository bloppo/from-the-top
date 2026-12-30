import { apiFiles } from './apiGenerator'
import { backendTests } from './backendTestGenerator'
import { migrations } from './migrationGenerator'
import { repositories } from './repositoryGenerator'
import { namedFields } from './typeScriptGenerator'
import type { ClassSpec, GeneratedFile, GenerationOptions, Resource } from './types'

export const fullProject: GenerationOptions = {
  frontend: true, tailwind: true, frontendTests: true,
  behaviors: true, api: true, repositories: true, migrations: true, configuration: true, tests: true,
}

export function resolveOptions(options: GenerationOptions): GenerationOptions {
  const frontend = options.frontend || options.tailwind || options.frontendTests
  const api = options.api || options.tests || frontend
  const repositories = options.repositories || api
  const migrations = options.migrations || repositories
  return { ...options, frontend, api, repositories, migrations, configuration: options.configuration || migrations }
}

function plural(name: string) {
  if (/[^aeiou]y$/.test(name)) return name.slice(0, -1) + 'ies'
  return name + (/(s|x|z|ch|sh)$/.test(name) ? 'es' : 's')
}

export function resourcesFor(projectName: string, classes: Map<string, ClassSpec>) {
  const resources: Resource[] = []
  const paths = new Set(['/api/commands'])
  for (const spec of classes.values()) {
    const { name, model } = spec
    if (!['entity', 'command', 'valueObject'].includes(model.kind)) continue
    const kind = model.kind === 'command' ? 'command' : model.rootFor ? 'root' : 'type'
    const slug = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase()
    const base = kind === 'command' ? '/api/commands/' + slug : '/api/' + plural(slug)
    let route = base
    if (kind !== 'type') {
      for (let n = 2; paths.has(route); n++) route = base + '-' + n
      paths.add(route)
    }
    const fields = namedFields(spec.fields.filter(f => f.direction !== 'Output')).map(({ field, name }) => ({
      name, type: field.dataType!, required: !!(field.required || field.identifier),
      identifier: !!field.identifier, unique: !!field.unique,
      values: field.dataType === 'Enum' ? field.enumValues : undefined,
      target: field.typeId ? classes.get(field.typeId)?.name : undefined,
      fallback: field.defaultValue || undefined,
    }))
    resources.push({ name, kind, fields, route, label: 'App_' + projectName + '_' + name })
  }
  return resources
}

function configuration(options: GenerationOptions): GeneratedFile[] {
  const pkg = {
    name: 'generated-domain', private: true, type: 'module', engines: { node: '>=22' },
    scripts: {
      build: 'tsc -p tsconfig.json',
      ...(options.api && { start: 'node --env-file-if-exists=.env dist/server.js' }),
      ...(options.migrations && { migrate: 'node --env-file-if-exists=.env dist/migrate.js' }),
      ...(options.tests && { test: 'npm run build && node --test dist/tests/api.test.js' }),
    },
    dependencies: {
      ...(options.api && { express: '^5.1.0' }),
      ...(options.migrations && { 'neo4j-driver': '^6.0.0' }),
    },
    devDependencies: {
      typescript: '^5.9.3', '@types/node': '^22.0.0',
      ...(options.api && { '@types/express': '^5.0.0' }),
      ...(options.tests && { supertest: '^7.1.4', '@types/supertest': '^6.0.0' }),
    },
  }
  return [
    { path: 'package.json', content: JSON.stringify(pkg, null, 2) + '\n' },
    { path: '.env.example', content: 'PORT=3000\nNEO4J_URI=neo4j://localhost:7687\nNEO4J_DATABASE=\nNEO4J_USER=\nNEO4J_PASSWORD=\n' },
    { path: '.gitignore', content: 'node_modules/\ndist/\n.env\n.env.*\n!.env.example\n' },
  ]
}

export const backendConfig = {
  compilerOptions: {
    target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true,
    rootDir: '.', outDir: 'dist', types: ['node'], skipLibCheck: true,
  },
  include: ['**/*.ts'], exclude: ['dist', 'node_modules', 'frontend'],
}

export function generateBackend(name: string, classes: Map<string, ClassSpec>, options: GenerationOptions) {
  const resources = resourcesFor(name, classes)
  const roots = resources.filter(r => r.kind === 'root')
  const files = configuration(options)
  const instructions = ['## Setup', '', 'Use Node.js 22.9 or newer. Run `npm install` and `npm run build`.', '']
  if (options.migrations) {
    files.push(...repositories(roots).filter(f => options.repositories || f.path.includes('/database/')), ...migrations(roots))
    instructions.push('Copy .env.example to .env and configure a dedicated Neo4j database.',
      'Review V001 before running `npm run migrate` explicitly. Run only one migration process at a time.',
      'After initial deployment preserve applied migrations and add schema changes in new numbered files.', '')
  }
  if (options.api) {
    files.push(...apiFiles(resources))
    instructions.push('## API', '', 'Implement authentication and authorization in api/middleware/authorize.ts before use.',
      'Access defaults to HTTP 401. Return allow only for authorized requests. Run `npm start` to listen on loopback.',
      'Send JSON fields directly. Read responses contain id (server UUID) and data (root snapshot).',
      'Lists return up to 100 records. PUT replaces a snapshot and must preserve modeled identifiers.',
      'Nested fields are stored inside the snapshot. Unique constraints cover root fields only.',
      'Valid authorized commands return 501 until their handlers are connected.', '')
    for (const r of resources.filter(r => r.kind !== 'type')) {
      instructions.push(r.kind === 'command' ? '- POST ' + r.route + ' (' + r.name + ':execute)' :
        '- GET, POST ' + r.route + ' and GET, PUT, DELETE ' + r.route + '/:id (' + r.name + ':read/create/update/delete)')
      instructions.push('  - Fields: ' + (r.fields.map(f => f.name + ' (' + (f.target || f.type) + ')').join(', ') || 'none'))
    }
  }
  if (options.tests) {
    files.push(...backendTests(resources))
    instructions.push('', 'Run `npm test` for Supertest checks with a mocked database. No Neo4j connection is required.')
  }
  return { files, instructions, resources }
}
