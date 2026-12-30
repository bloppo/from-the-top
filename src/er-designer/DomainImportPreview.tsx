import ImportPreview from './ImportPreview'
import type { ImportResult } from './types'

export default function DomainImportPreview({ result }: { result: ImportResult }) {
  const enums = result.model.tables.flatMap(t => t.columns.filter(c => c.businessDefinition)
    .map(c => ({ id: c.id, label: t.name + '.' + c.name, values: c.businessDefinition })))
  return <div className="grid min-w-0 gap-3 break-words">
    <ImportPreview result={result}/>
    {!!enums.length && <details className="rounded-md border border-slate-200 p-2">
      <summary className="cursor-pointer font-medium">Enums stored as TEXT ({enums.length})</summary>
      <p className="my-2 text-slate-600">Values are documented in the dictionary. SQL does not enforce them.</p>
      {enums.map(field => <p key={field.id}><strong>{field.label}</strong> · {field.values}</p>)}
    </details>}
  </div>
}
