import type { BackendField, PreviewPayload, PreviewRecord, PreviewResource } from './types'

function scalar(field: BackendField, index: number) {
  const day = '2026-01-0' + (index + 1)
  switch (field.type) {
    case 'Boolean': return index % 2 === 0
    case 'Integer': return index + 1
    case 'Decimal': return index + 1.25
    case 'Date': return day
    case 'DateTime': return day + 'T12:00:00.000Z'
    case 'UUID': return '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0')
    case 'Enum': return field.values?.[index % field.values.length]
    default: return field.name + ' ' + (index + 1)
  }
}

export function sampleRecords(root: PreviewResource, resources: PreviewResource[]): PreviewRecord[] {
  const types = new Map(resources.map(r => [r.name, r]))
  const rows: PreviewRecord[] = []
  for (let index = 0; index < 3; index++) {
    let budget = 256
    function dataFor(resource: PreviewResource, path: string[]): PreviewPayload | undefined {
      if (path.includes(resource.name) || path.length >= 32 || --budget < 0) return
      const data: PreviewPayload = {}
      for (const field of resource.fields) {
        const nested = types.get(field.target ?? '')
        const value = field.type === 'Custom' ? nested && dataFor(nested, [...path, resource.name]) : scalar(field, index)
        if (value === undefined) {
          if (field.required) return
        } else data[field.name] = value
      }
      return data
    }
    const data = dataFor(root, [])
    if (!data || root.fields.some(f => (f.unique || f.identifier) && data[f.name] !== undefined &&
      rows.some(row => JSON.stringify(row.data[f.name]) === JSON.stringify(data[f.name])))) break
    rows.push({ id: 'sample-' + (index + 1), data })
  }
  return rows
}
