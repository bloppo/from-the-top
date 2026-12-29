import type { GeneratedFile, LinkedSpec } from './types'
import { resultType } from './behaviorGenerator'
import { identifier } from './typeScriptGenerator'

export function generateHandler(spec: LinkedSpec, used: Set<string>): GeneratedFile {
  const command = spec.model.kind === 'command'
  const folder = command ? 'command-handlers' : 'event-handlers'
  const handler = identifier(spec.name + 'Handler', used)
  const result = resultType(spec)
  const types = result === 'void' ? spec.name : spec.name + ', ' + result
  const lines = ["import type { " + types + " } from '../../domain/" + spec.folder + '/' + spec.name + ".js'"]
  const params = spec.dependencies.map(dep => {
    lines.push("import type { " + dep.name + " } from '../../domain/" + dep.folder + '/' + dep.name + ".js'")
    return 'private readonly run' + dep.name + ': ' + dep.name
  })
  lines.push('', 'export class ' + handler + ' {')
  if (params.length) lines.push('  constructor(\n    ' + params.join(',\n    ') + ',\n  ) {}', '')
  const arg = command ? 'command' : 'event'
  lines.push('  handle(' + arg + ': ' + spec.name + '): ' + result + ' {',
    command ? '    // TODO: Resolve entities, map inputs and invoke behaviors in the required order.' :
      '    // TODO: Implement the application response to this event.',
    "    throw new globalThis.Error('" + handler + " is not implemented')", '  }', '}', '')
  return { path: 'application/' + folder + '/' + handler + '.ts', content: lines.join('\n') }
}
