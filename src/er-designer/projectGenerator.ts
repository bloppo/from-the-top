import { apiSpecs, generateAPIs } from './apiGenerator'
import { documentation } from './documentationGenerator'
import { generateOpenAPI } from './openApiGenerator'
import { projectTemplates } from './projectTemplates'
import { generateReact } from './reactGenerator'
import { generateSQL } from './sqlGenerator'
import { generateTypeScript } from './typescriptGenerator'
import type { Model } from './types'

export type Project = { files: Record<string, string>, errors: string[], warnings: string[] }

export function checkImports(files: Project['files']) {
  const { dependencies, devDependencies } = JSON.parse(files['package.json'])
  const packages = new Set([...Object.keys(dependencies), ...Object.keys(devDependencies)])
  const errors: string[] = []
  for (const [path, content] of Object.entries(files)) {
    if (!/\.tsx?$/.test(path)) continue
    for (const [, target] of content.matchAll(/^import (?:.* from )?'([^']+)'/gm)) {
      if (target === 'node:test' || target === 'node:assert/strict') continue
      if (target.startsWith('.')) {
        const local = new URL(target, 'https://project.local/' + path).pathname.slice(1).replace(/\.js$/, '.ts')
        if (files[local] || files[local + 'x']) continue
      } else if (packages.has(target.split('/').slice(0, target.startsWith('@') ? 2 : 1).join('/'))) continue
      errors.push(path + ' needs ' + target)
    }
  }
  return errors
}

export function generateProject(model: Model, applicationName?: string): Project {
  const { sql, issues } = generateSQL(model)
  const errors: string[] = []
  const warnings: string[] = []
  for (const issue of issues) {
    const messages = issue.severity === 'Error' ? errors : warnings
    messages.push([issue.table?.name, issue.message].filter(Boolean).join(' · '))
  }
  const targets = new Set<string>()
  for (const link of model.relationships) {
    if (link.cardinality === 'M:N') continue
    if (targets.has(link.target)) errors.push('Use a separate column for each foreign key.')
    targets.add(link.target)
  }
  if (!sql || errors.length) return { errors, warnings, files: {} }
  const specs = apiSpecs(model)
  const types = generateTypeScript(model)
  const permissions = new Set(specs.flatMap(s => s.routes.map(r => r.permission)))
  const files: Project['files'] = {
    ...projectTemplates(types.map(t => t.typeName), types.map(t => t.tableName), [...permissions],
      applicationName ? { name: applicationName, paths: specs.map(s => s.routes.find(r => r.method === 'findAll')?.path) } : undefined),
    'database/schema.sql': sql,
    'documentation/model.md': documentation(model, 'md'),
  }
  const folders = { Page: 'frontend/pages', Form: 'frontend/components', 'API client': 'frontend/api' }
  const groups = [
    ...types.map(file => ({ file, folder: 'shared/types' })),
    ...specs.map(s => ({ file: s.repository, folder: 'backend/repositories' })),
    ...generateAPIs(model).map(file => ({ file, folder: 'backend/routes' })),
    ...generateOpenAPI(model).map(file => ({ file, folder: 'documentation' })),
    ...generateReact(model).map(file => ({ file, folder: folders[file.part!] })),
  ]
  for (const { file, folder } of groups) {
    const path = folder + '/' + file.filename
    if (!file.content || files[path]) {
      errors.push('Cannot generate ' + path)
      continue
    }
    warnings.push(...file.warnings.map(w => file.tableName + ' · ' + w))
    if (folder === 'documentation') {
      const doc = JSON.parse(file.content)
      doc.components.securitySchemes.session = { type: 'http', scheme: 'basic' }
      files[path] = JSON.stringify(doc, null, 2)
    } else {
      files[path] = file.content.replace(/^import .* from '\.\/.*'$/gm, line => {
        const dir = line.endsWith(".types.js'") ? '../../shared/types/' :
          line.endsWith(".repository.js'") ? '../repositories/' :
          line.endsWith("Form.js'") ? '../components/' : '../api/'
        return line.replace("'./", "'" + dir)
      })
    }
  }
  // Combined exports check the complete import graph after attaching domain mappings.
  if (!applicationName) errors.push(...checkImports(files))
  return { files, errors, warnings: [...new Set(warnings)] }
}
