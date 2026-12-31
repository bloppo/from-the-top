import type { Application } from './applicationGenerator'

export default function ApplicationMappingPreview({ result }: { result: Application }) {
  return <section className="min-w-0 space-y-2 text-sm">
    <h3 className="font-semibold">Mapping review</h3>
    {!!result.errors.length && <div role="alert" className="max-h-48 overflow-y-auto rounded-md bg-red-50 p-3 text-red-900">
      <strong>Resolve these issues before export.</strong>
      {result.errors.map((error, i) => <p className="break-words" key={i}>{error}</p>)}
    </div>}
    {!!result.mappings.length && <div className="max-h-56 overflow-auto rounded-lg border border-blue-200">
      <table className="w-full text-left">
        <thead className="sticky top-0 bg-blue-200 text-blue-950">
          <tr><th className="p-2">Domain entity</th><th className="p-2">PostgreSQL table</th><th className="p-2">Fields</th></tr>
        </thead>
        <tbody>{result.mappings.map(m => <tr key={m.entity} className="align-top odd:bg-blue-50 even:bg-sky-100">
          <td className="p-2 font-semibold">{m.entity}</td>
          <td className="p-2">{m.table}</td>
          <td className="p-2"><details>
            <summary className="cursor-pointer text-blue-900">{m.fields.length} mappings</summary>
            {m.fields.map(f => <p className="break-words" key={f.column}>{f.path.join('.')} → {f.column}
              {f.reference && ' (FK)'}{f.nullable && ' · optional'}</p>)}
          </details></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {!!result.warnings.length && <details className="rounded-md bg-amber-50 p-2 text-amber-950">
      <summary className="cursor-pointer">Warnings ({result.warnings.length})</summary>
      {result.warnings.map((warning, i) => <p key={i}>{warning}</p>)}
    </details>}
    {!result.errors.length && <p role="status">{Object.keys(result.files).length} files ready for export.</p>}
  </section>
}
