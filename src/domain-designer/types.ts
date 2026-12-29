export const labels = { project: 'Project', domain: 'Domain', context: 'Bounded context' }
export type Kind = keyof typeof labels
export const classifications = ['Core', 'Supporting', 'Generic'] as const
export type Model = {
  id: string
  kind: Kind
  parentId: string
  name: string
  description: string
  classification?: typeof classifications[number]
  responsibilities?: string
  createdAt: string
  updatedAt: string
}
export type Draft = Pick<Model, 'name' | 'description' | 'classification' | 'responsibilities'>
export type Editor =
  | { action: 'create'; kind: Kind; parent?: Model }
  | { action: 'edit' | 'delete'; model: Model }
