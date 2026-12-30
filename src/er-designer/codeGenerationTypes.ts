export type GenerationMode = 'TypeScript Types' | 'Repositories'

export type GeneratedFile = {
  typeName: string
  tableId: string
  tableName: string
  filename: string
  content: string
  warnings: string[]
}
