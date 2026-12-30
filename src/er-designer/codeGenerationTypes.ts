export const generationModes = ['TypeScript Types', 'Repositories', 'REST APIs', 'OpenAPI', 'React Frontend'] as const
export type GenerationMode = typeof generationModes[number]

export type GeneratedFile = {
  part?: 'Page' | 'Form' | 'API client'
  typeName: string
  tableId: string
  tableName: string
  filename: string
  content: string
  warnings: string[]
}
