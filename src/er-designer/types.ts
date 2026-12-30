export const designerViews = ['Diagram', 'Dictionary', 'Documentation', 'Code'] as const
export type DesignerView = typeof designerViews[number]

export type Column = {
  description?: string
  businessDefinition?: string
  id: string
  name: string
  dataType: string
  primary: boolean
  unique: boolean
  nullable: boolean
  defaultValue: string
}
export type Table = { id: string, name: string, columns: Column[], x: number, y: number, description?: string }
export type Link = { id: string, source: string, target: string, cardinality: '1:1' | '1:N' | 'M:N', description?: string }
export type Model = { id: string, name: string, revision: number, tables: Table[], relationships: Link[], description?: string }
export type Version = Pick<Model, 'revision' | 'name'> & {
  actor: string
  kind: string
  createdAt: number
  description: string
  label: string
  notes: string
}
export type Editor =
  | { kind: 'model' | 'table', table?: Table, rename?: boolean }
  | { kind: 'column', table: Table, column?: Column }
  | { kind: 'link', link: Link }
export type CatalogEntry = { schema: string, name: string }
export type SourceTable = {
  name: string
  schema?: string
  columns: { name: string, dataType: string, nullable: boolean, hasDefault?: boolean, defaultValue?: string }[]
  constraints: { kind: 'p' | 'u' | 'f' | 'c', name?: string, columns: string[], target?: string, schema?: string, field?: string }[]
}
export type ImportResult = { model: Model, warnings: string[], errors: string[], source?: SourceTable[] }
export type Baseline = ImportResult & { schema?: string }

export type Actions = {
  create: boolean
  update: boolean
  remove: boolean
  edit: (editor: Editor) => void
  save: (model: Model) => void
}
export const button = 'rounded-md border border-blue-200 bg-white px-3 py-1.5 text-sm font-medium text-blue-900 hover:bg-blue-50 disabled:opacity-50'
export const input = 'block w-full rounded-md border border-slate-300 bg-white p-2 text-sm text-slate-900'
