import type { Model as DomainRecord } from '../domain-designer/types'
import type { Column } from './types'

const scalarTypes = {
  String: 'TEXT', Integer: 'INTEGER', Decimal: 'NUMERIC', Boolean: 'BOOLEAN',
  Date: 'DATE', DateTime: 'TIMESTAMPTZ', UUID: 'UUID', Enum: 'TEXT',
}

export function nestedName(prefix: string, name: string) {
  return prefix ? prefix + name.charAt(0).toUpperCase() + name.slice(1) : name
}

export function describe(text: string, label: string, warnings: string[]) {
  if (text.length > 1000) warnings.push(label + ' documentation was shortened to 1,000 characters.')
  return text.slice(0, 1000)
}

export function mapColumn(field: DomainRecord, id: string, name: string, nullable: boolean,
  description: string, warnings: string[], reference?: Column): Column {
  const type = field.dataType
  const dataType = reference?.dataType ?? (type && type !== 'Custom' ? scalarTypes[type] : undefined)
  if (!dataType) throw new Error('Unsupported type for ' + name + '.')
  const primary = !!field.identifier
  const column: Column = {
    id, name, dataType, primary, unique: primary || !!field.unique,
    nullable: !primary && nullable, defaultValue: field.defaultValue ?? '',
    description: describe(description, name, warnings),
  }
  if (column.defaultValue.length > 200) throw new Error(name + ' has a default longer than 200 characters.')
  if (type === 'Enum') {
    if (!field.enumValues?.length || (column.defaultValue && !field.enumValues.includes(column.defaultValue))) {
      throw new Error('Invalid enum for ' + name + '.')
    }
    column.businessDefinition = describe('Allowed values: ' + field.enumValues.join(', '), name, warnings)
  }
  return column
}
