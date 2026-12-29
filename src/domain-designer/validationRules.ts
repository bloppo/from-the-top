import { dataTypes } from './types'
import type { Model, Severity } from './types'

export type ReportIssue = (severity: Severity, message: string, correction: string) => void

function validDefault(field: Model, value: string) {
  switch (field.dataType) {
    case 'String': return true
    case 'Integer': return /^-?\d+$/.test(value)
    case 'Decimal': return /^-?\d+(\.\d+)?$/.test(value)
    case 'Boolean': return value === 'true' || value === 'false'
    case 'UUID': return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
    case 'Enum': return field.enumValues?.includes(value)
    case 'Date':
    case 'DateTime': {
      const day = value.slice(0, 10)
      return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().startsWith(day) &&
        (field.dataType === 'Date' ? value.length === 10 : value[10] === 'T' && Number.isFinite(Date.parse(value)))
    }
    default: return false
  }
}

export function checkField(field: Model, owner: Model, customTypeValid: boolean, report: ReportIssue) {
  if (field.identifier && (field.kind !== 'attribute' || owner.kind !== 'entity')) {
    report('Error', 'Only entity attributes can be identifiers.', 'Remove the identifier flag from this field.')
  }
  if (field.kind === 'parameter' && field.direction !== 'Input' && field.direction !== 'Output') {
    report('Error', 'Parameter direction is missing or invalid.', 'Choose Input or Output.')
  }
  if (!field.dataType || !dataTypes.includes(field.dataType)) {
    report('Error', 'Unknown field type.', 'Choose a supported data type.')
    return
  }
  if (field.dataType === 'Custom' && !customTypeValid) {
    report('Error', 'Invalid custom type.', 'Choose an entity or value object in this bounded context.')
  }
  if (field.dataType === 'Enum') {
    const values = field.enumValues?.map(v => v.trim()) ?? []
    if (!values.length || values.includes('') || new Set(values).size !== values.length) {
      report('Error', 'Invalid enumeration.', 'Enter distinct, nonempty enum values.')
    }
  }
  if (field.defaultValue && !validDefault(field, field.defaultValue)) {
    report('Error', 'Default does not match the field type.', 'Clear the default or enter a valid ' + field.dataType + ' value.')
  }
}

export function checkConventions(item: Model, report: ReportIssue) {
  if (!item.description?.trim()) {
    report('Suggestion', 'Missing description.', 'Describe the purpose of this record in the domain.')
  }
  const field = item.kind === 'attribute' || item.kind === 'parameter'
  if (['project', 'domain', 'context'].includes(item.kind)) return
  const convention = field ? /^\p{Ll}[\p{L}\p{N}]*$/u : /^\p{Lu}[\p{L}\p{N}]*$/u
  if (!convention.test(item.name)) {
    report('Suggestion', 'Inconsistent naming.', field ? 'Use camelCase, such as matchId.' : 'Use PascalCase, such as MovePiece.')
  }
}
