import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { download } from './codeExport'
import type { GeneratedFile } from './types'

export default function CodePreview({ file }: { file: GeneratedFile }) {
  const [message, setMessage] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(file.content)
      setMessage('Copied')
    } catch {
      setMessage('Clipboard unavailable. Select the text below to copy it.')
    }
  }
  return <section className="min-w-0 bg-slate-900 text-slate-100" aria-label="Code preview">
    <div className="flex flex-wrap items-center gap-3 border-b border-slate-700 px-4 py-3 text-sm">
      <h3 className="mr-auto font-mono text-sky-100 wrap-anywhere">{file.path}</h3>
      <button onClick={copy} className="flex items-center gap-1 hover:text-sky-300"><Copy size={15} />Copy</button>
      <button onClick={() => download(file.path.split('/').pop()!, file.content)}
        className="flex items-center gap-1 hover:text-sky-300"><Download size={15} />Download file</button>
    </div>
    {message && <p role="status" className="px-4 pt-2 text-sm text-sky-200">{message}</p>}
    <pre tabIndex={0} className="max-h-[55vh] min-h-60 overflow-auto p-5 font-mono text-sm leading-6"><code>{file.content}</code></pre>
  </section>
}
