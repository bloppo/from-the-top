import { useState } from 'react'
import type { GeneratedFile, GenerationMode } from './codeGenerationTypes'
import { button } from './types'

export default function CodePreview({ file, mode }: { file: GeneratedFile, mode: GenerationMode }) {
  const [notice, setNotice] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(file.content)
      setNotice(mode === 'OpenAPI' ? 'OpenAPI copied.' : 'TypeScript copied.')
    } catch {
      setNotice('Clipboard unavailable. Select and copy the preview manually.')
    }
  }
  function download() {
    const link = document.createElement('a')
    const type = mode === 'OpenAPI' ? 'application/json' : 'text/plain;charset=utf-8'
    link.href = URL.createObjectURL(new Blob([file.content], { type }))
    link.download = file.filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return <section className="min-w-0 overflow-hidden rounded-lg border border-slate-200">
    <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-3">
      <code className="mr-auto break-all text-sm font-semibold text-slate-800">{file.filename}</code>
      <span role="status" className="text-xs text-slate-700">{notice}</span>
      <button className={button} disabled={!file.content} onClick={copy}>Copy code</button>
      <button className={button} disabled={!file.content} onClick={download}>Download {file.filename.slice(file.filename.lastIndexOf('.'))}</button>
    </div>
    {mode === 'REST APIs' && !!file.content && <p className="border-t bg-blue-50 px-4 py-2 text-sm text-blue-950">
      Requires <code>{file.typeName}.repository.ts</code> and <code>{file.typeName}.types.ts</code>. No endpoints are registered here.
    </p>}
    {mode === 'Repositories' && !!file.content && <p className="border-t bg-blue-50 px-4 py-2 text-sm text-blue-950">
      Requires <code>{file.typeName}.types.ts</code> from TypeScript Types.
    </p>}
    {!!file.warnings.length && <ul className="list-inside list-disc bg-amber-50 px-4 py-2 text-sm text-amber-950">
      {file.warnings.map(w => <li key={w}>{w}</li>)}
    </ul>}
    <textarea readOnly value={file.content} aria-label={mode === 'Repositories' ? 'Repository preview' :
      mode === 'TypeScript Types' ? 'TypeScript preview' : mode + ' preview'} spellCheck={false} wrap="off"
      className="block h-[54vh] min-h-80 w-full resize-y bg-slate-900 p-4 font-mono text-sm leading-6 text-sky-100"/>
  </section>
}
