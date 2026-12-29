import type { ClassSpec, LinkedSpec } from './types'
import { classBody, domainFile } from './typeScriptGenerator'

export function resultType(spec: ClassSpec) {
  return spec.model.kind !== 'event' && spec.fields.some(f => f.direction === 'Output') ? spec.name + '$Result' : 'void'
}

// Synthetic names contain "$", which cannot collide with normalized model names.
export function generateOperation(spec: LinkedSpec, classes: Map<string, ClassSpec>) {
  const { model, name, dependencies } = spec
  const imports = new Set<string>()
  const bodies: string[] = []
  const inputs = spec.fields.filter(f => f.direction === 'Input')
  const outputs = spec.fields.filter(f => f.direction === 'Output')
  const command = model.kind === 'command'
  const inputName = command ? name : name + '$Input'
  if (command || inputs.length) {
    bodies.push(classBody({ ...spec, name: inputName, fields: inputs }, classes, imports))
  }
  if (outputs.length) {
    bodies.push(classBody({ ...spec, name: resultType(spec), fields: outputs }, classes, imports))
  }
  if (command) return domainFile(spec, imports, bodies)

  const description = JSON.stringify(model.description || model.name)
  const lines: string[] = []
  if (model.kind === 'rule') {
    lines.push('export interface ' + name + '$Rule {', '  isSatisfiedBy(context: unknown): boolean', '}', '',
      'export class ' + name + ' implements ' + name + '$Rule {',
      '  static readonly description = ' + description, '',
      '  isSatisfiedBy(context: unknown): boolean {',
      '    // TODO: Define the context and evaluate the business rule.')
  } else {
    const params: string[] = []
    const events: string[] = []
    const dependenciesToInject: string[] = []
    for (const dep of dependencies) {
      const type = dep.model.kind === 'rule' ? dep.name + '$Rule' : dep.name
      imports.add("import type { " + type + " } from '../" + dep.folder + '/' + dep.name + ".js'")
      if (dep.model.kind === 'entity') params.push('entity' + dep.name + ': ' + type)
      if (dep.model.kind === 'rule') dependenciesToInject.push('private readonly rule' + dep.name + ': ' + type)
      if (dep.model.kind === 'event') events.push(type)
    }
    if (events.length) dependenciesToInject.push('private readonly emit: (event: ' + events.join(' | ') + ') => void')
    if (inputs.length) params.unshift('input: ' + inputName)
    lines.push('export class ' + name + ' {', '  static readonly description = ' + description, '')
    if (dependenciesToInject.length) lines.push('  constructor(\n    ' + dependenciesToInject.join(',\n    ') + ',\n  ) {}', '')
    lines.push('  execute(' + params.join(', ') + '): ' + resultType(spec) + ' {',
      '    // TODO: Check applicable rules, apply the operation and emit resulting events.')
  }
  lines.push("    throw new globalThis.Error('" + name + " is not implemented')", '  }', '}', '')
  bodies.push(lines.join('\n'))
  return domainFile(spec, imports, bodies)
}
