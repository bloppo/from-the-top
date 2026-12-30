import type { Model } from './types'
import type { ApiSpec } from './apiGenerator'
import { formRule } from './validationGenerator'
import { formTemplate } from './reactTemplates'

export function formFields(model: Model, specs: ApiSpec[], spec: ApiSpec, warnings: string[]) {
  return spec.table.columns.map(column => {
    const rule = formRule(column)
    const links = model.relationships.filter(link => link.target === column.id && link.cardinality !== 'M:N')
    const parent = specs.find(s => s.table.columns.some(c => c.id === links[0]?.source))
    const key = parent?.table.columns.find(c => c.id === links[0]?.source)
    const route = parent?.routes.find(r => r.method === 'findAll')
    if (links.length === 1 && parent && key && route && !['unsupported','json'].includes(rule.kind)) {
      const label = parent.table.columns.find(c => /^(name|title|label)$/i.test(c.name))
      return { ...rule, relation: { path: route.path, permission: route.permission, key: key.name, label: label?.name } }
    }
    if (links.length) warnings.push(column.name + ' needs a manual value because the reference is ambiguous or unavailable.')
    return rule
  })
}

export function formSource(model: Model, specs: ApiSpec[], spec: ApiSpec, warnings: string[]) {
  const name = spec.repository.typeName
  const fields = formFields(model, specs, spec, warnings)
  return `import { useEffect, useRef, useState } from 'react'
import { lookup, saveRow, title, type Changes, type Row } from './${name}Api.js'

type Draft = { mode: 'value' | 'null' | 'default', text: string }
type Props = { row: Row | null, permissions: readonly string[], close: () => void, saved: () => void }
type Relation = { path: string, permission: string, key: string, label?: string }
type Field = {
  name: keyof Row & string, kind: string, primary: boolean, required: boolean, nullable: boolean,
  defaulted: boolean, zoned: boolean, hint: string, relation?: Relation, pattern?: string,
  minimum?: number, maximum?: number, maxLength?: number, precision?: number, scale?: number
}
export const fields: Field[] = ${JSON.stringify(fields, null, 2)}

${formTemplate.replaceAll('__Table__', name)}`
}
