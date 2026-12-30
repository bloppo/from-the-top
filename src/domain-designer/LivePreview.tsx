import { useEffect, useMemo, useRef, useState } from 'react'
import { previewProject } from './codeGenerator'
import { frontendResources } from './frontendGenerator'
import PreviewFrame from './PreviewFrame'
import PreviewToolbar from './PreviewToolbar'
import type { Model, PreviewMode } from './types'

type Props = { project: Model; models: Model[]; review: () => void }

export default function LivePreview({ project, models, review }: Props) {
  const [mode, change] = useState<PreviewMode>('Desktop')
  const [revision, reset] = useState(0)
  const [full, setFull] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const { report, resources } = useMemo(() => previewProject(project, models), [project, models])
  const screens = useMemo(() => frontendResources(resources), [resources])

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === panel.current)
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  async function toggle() {
    if (document.fullscreenElement === panel.current) await document.exitFullscreen()
    else if (full) setFull(false)
    else {
      try { await panel.current?.requestFullscreen() }
      catch { setFull(true) }
    }
  }

  if (report.counts.Error) return <section className="page-card space-y-3">
    <p>Resolve validation errors before previewing this project.</p>
    <button className="action-primary" onClick={review}>Review validation</button>
  </section>
  if (!screens.some(r => r.kind !== 'type')) return <p className="page-card">
    Add an aggregate root or command to preview application screens.
  </p>

  return <section ref={panel} aria-label="Live application preview"
    className={'flex min-w-0 flex-col overflow-hidden border border-slate-200 bg-white ' +
      (full ? 'fixed inset-0 z-50 h-dvh' : 'h-[70dvh] min-h-[440px] rounded-xl')}>
    <PreviewToolbar mode={mode} change={change} reset={() => reset(n => n + 1)} full={full} toggle={toggle} />
    <PreviewFrame key={JSON.stringify([project.name, screens])} project={project.name} resources={screens}
      mode={mode} revision={revision} />
    <p className="px-4 py-2 text-xs text-slate-600">Preview only · Commands are simulated. Temporary records reset when you leave this view.</p>
  </section>
}
