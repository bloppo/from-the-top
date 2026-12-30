export const generationModes = ['TypeScript Types', 'Repositories', 'REST APIs', 'OpenAPI'] as const
export type GenerationMode = typeof generationModes[number]

export type GeneratedFile = {
  typeName: string
  tableId: string
  tableName: string
  filename: string
  content: string
  warnings: string[]
}
