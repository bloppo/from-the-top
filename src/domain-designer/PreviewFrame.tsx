import { useState } from 'react'
import { createPortal } from 'react-dom'
import { previewStyles } from './frontendGenerator'
import PreviewRuntime from './previewRuntime'
import type { PreviewMode, PreviewResource } from './types'

const frameHtml = `<!doctype html><html lang="en"><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'">
<style>${previewStyles}</style></head><body></body></html>`

type Props = { project: string; resources: PreviewResource[]; mode: PreviewMode; revision: number }

export default function PreviewFrame({ project, resources, mode, revision }: Props) {
  const [body, setBody] = useState<HTMLElement | null>(null)
  const width = { Desktop: '100%', Tablet: '768px', Mobile: '390px' }[mode]
  return <div className="min-h-0 flex-1 overflow-auto bg-slate-200 p-2">
    <iframe title="Generated application preview" sandbox="allow-same-origin allow-forms"
      className="mx-auto block h-full rounded-lg border-0 bg-white shadow-sm ring-1 ring-slate-300"
      style={{ width }} srcDoc={frameHtml} onLoad={e => setBody(e.currentTarget.contentDocument?.body ?? null)} />
    {body && createPortal(<PreviewRuntime key={revision} project={project} resources={resources} />, body)}
  </div>
}
