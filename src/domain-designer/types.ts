export const labels = { project: 'Project', domain: 'Domain', context: 'Bounded context',
  aggregate: 'Aggregate', entity: 'Entity', valueObject: 'Value object', attribute: 'Attribute' }
export const childKinds: Record<Kind, Kind[]> = {
  project: ['domain'], domain: ['context'], context: ['aggregate', 'valueObject'],
  aggregate: ['entity'], entity: ['attribute'], valueObject: ['attribute'], attribute: [],
}
export const dataTypes = ['String', 'Integer', 'Decimal', 'Boolean', 'Date', 'DateTime', 'UUID', 'Enum', 'Custom'] as const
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
  rootFor?: string
  dataType?: typeof dataTypes[number]
  typeId?: string
  enumValues?: string[]
  defaultValue?: string
  identifier?: boolean
  required?: boolean
  unique?: boolean
  createdAt: string
  updatedAt: string
}
export type Draft = Omit<Model, 'kind' | 'id' | 'parentId' | 'createdAt' | 'updatedAt' | 'rootFor' | 'enumValues'> &
  { makeRoot?: boolean; enumValues?: string }
export type Editor =
  | { action: 'create'; kind: Kind; parent?: Model }
  | { action: 'edit' | 'delete'; model: Model }

export function lineage(models: Model[], item?: Model) {
  const path: Model[] = []
  while (item) {
    path.push(item)
    const parentId: string = item.parentId
    item = models.find(m => m.id === parentId)
  }
  return path
}
