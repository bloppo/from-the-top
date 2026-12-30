export const labels = { project: 'Project', domain: 'Domain', context: 'Bounded context',
  aggregate: 'Aggregate', entity: 'Entity', valueObject: 'Value object', attribute: 'Attribute',
  command: 'Command', behavior: 'Behavior', rule: 'Business rule', event: 'Domain event', parameter: 'Parameter' }
export const childKinds: Record<Kind, Kind[]> = {
  project: ['domain'], domain: ['context'], context: ['aggregate', 'valueObject'],
  aggregate: ['entity', 'command', 'rule', 'behavior', 'event'],
  command: ['parameter'], behavior: ['parameter'], event: ['parameter'], rule: [], parameter: [], entity: ['attribute'], valueObject: ['attribute'], attribute: [],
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
  links?: string[]
  direction?: 'Input' | 'Output'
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

export const relations: Partial<Record<Kind, Partial<Record<Kind, string>>>> = {
  context: { context: 'Depends on' },
  command: { behavior: 'Invokes' },
  behavior: { entity: 'Operates on', rule: 'Governed by', event: 'Emits' },
}

export const views = { domain: 'Domain Model', flow: 'Behavior Flow', contexts: 'Context Map' }
export type View = keyof typeof views
export type Point = { x: number; y: number }
export type DiagramPosition = Point & { id: string }

export type Severity = 'Error' | 'Warning' | 'Suggestion'
export type Finding = {
  model: Model
  path: string
  severity: Severity
  message: string
  correction: string
}
export type ValidationReport = {
  findings: Finding[]
  counts: Record<Severity, number>
  total: number
  healthy: number
}

export type GeneratedFile = { path: string; content: string }
export type ClassSpec = { model: Model; name: string; folder: string; fields: Model[] }

export type LinkedSpec = ClassSpec & { dependencies: ClassSpec[] }

export type GenerationOptions = {
  behaviors: boolean
  api: boolean
  repositories: boolean
  migrations: boolean
  configuration: boolean
  tests: boolean
  frontend: boolean
  tailwind: boolean
  frontendTests: boolean
}

export type BackendField = {
  name: string
  type: string
  required: boolean
  identifier: boolean
  unique: boolean
  values?: string[]
  target?: string
  fallback?: string
}

export type Resource = {
  name: string
  label: string
  route: string
  kind: 'root' | 'command' | 'type'
  fields: BackendField[]
}

export type PreviewResource = Omit<Resource, 'label'> & { title: string }
export type PreviewPayload = Record<string, unknown>
export type PreviewRecord = { id: string; data: PreviewPayload }
export type PreviewMode = 'Desktop' | 'Tablet' | 'Mobile'
