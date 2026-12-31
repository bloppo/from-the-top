import { identifier, namedFields } from '../domain-designer/typeScriptGenerator'
import type { Model as DomainRecord } from '../domain-designer/types'
import { nestedName } from './domainMapping'
import { generateTypeScript } from './typescriptGenerator'
import type { Model } from './types'

export type FieldMapping = {
  path: string[]
  column: string
  nullable: boolean
  required: boolean
  type: DomainRecord['dataType']
  values?: string[]
  reference?: { name: string, folder: string, key: string }
}

export type Embedded = { path: string[], name: string, optional: boolean }

export type EntityMapping = {
  entity: string
  folder: string
  table: string
  row: string
  fields: FieldMapping[]
  embedded: Embedded[]
}

export function mapEntities(records: DomainRecord[], model: Model): EntityMapping[] {
  // Use the same allocation order as Domain Designer, including normalized name collisions.
  const order = (a: DomainRecord, b: DomainRecord) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
  const types = records.filter(r => r.kind === 'entity' || r.kind === 'valueObject').sort(order)
  const used = new Set<string>()
  const classes = new Map(types.map(r => [r.id, {
    record: r, name: identifier(r.name, used),
    fields: namedFields(records.filter(f => f.kind === 'attribute' && f.parentId === r.id).sort(order)),
  }]))
  const rows = generateTypeScript(model)
  return types.filter(r => r.kind === 'entity').map(entity => {
    const table = model.tables.find(t => t.name === entity.name)!
    const fields: FieldMapping[] = []
    const embedded: Embedded[] = []
    function visit(owner: string, prefix: string, parent: string[]) {
      for (const { field, name } of classes.get(owner)!.fields) {
        const path = [...parent, name]
        let column = nestedName(prefix, field.name)
        let scalar = field
        let reference: FieldMapping['reference']
        if (field.dataType === 'Custom') {
          const target = classes.get(field.typeId!)!
          if (target.record.kind === 'valueObject') {
            embedded.push({ path, name: target.name, optional: !field.required })
            visit(target.record.id, column, path)
            continue
          }
          const key = target.fields.find(f => f.field.identifier)!
          reference = { name: target.name, folder: target.record.rootFor ? 'aggregates' : 'entities', key: key.name }
          path.push(key.name)
          scalar = key.field
          if (!/(?:Id|ID|_id|^id)$/.test(column)) column += 'Id'
        }
        const match = table.columns.find(c => c.name === column)
        if (!match) throw new Error('Missing column ' + table.name + '.' + column)
        fields.push({ path, column, type: scalar.dataType, nullable: match.nullable, reference,
          required: !!(field.required || field.identifier),
          values: scalar.dataType === 'Enum' ? scalar.enumValues : undefined })
      }
    }
    visit(entity.id, '', [])
    return {
      entity: classes.get(entity.id)!.name, folder: entity.rootFor ? 'aggregates' : 'entities',
      table: table.name, row: rows.find(r => r.tableId === table.id)!.typeName, fields, embedded,
    }
  })
}
