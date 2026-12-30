import { apiSpecs } from './apiGenerator'
import { clientSource } from './apiClientGenerator'
import { formSource } from './formGenerator'
import { pageTemplate } from './reactTemplates'
import type { GeneratedFile } from './codeGenerationTypes'
import type { Model } from './types'

export function generateReact(model: Model): GeneratedFile[] {
  const specs = apiSpecs(model)
  return specs.flatMap((spec): GeneratedFile[] => {
    const { repository, routes, warnings } = spec
    const name = repository.typeName
    const file = (part: GeneratedFile['part'], suffix: string, content: string): GeneratedFile =>
      ({ ...repository, filename: name + suffix, part, content, warnings })
    if (!routes.length) return [file('Page', 'Page.tsx', '')]
    const form = formSource(model, specs, spec, warnings)
    return [
      file('Page', 'Page.tsx', pageTemplate.replaceAll('__Table__', name)),
      file('Form', 'Form.tsx', form),
      file('API client', 'Api.ts', clientSource(spec)),
    ]
  })
}
