import { Maximize, Minimize, Monitor, RotateCcw, Smartphone, Tablet } from 'lucide-react'
import type { PreviewMode } from './types'

const modes = { Desktop: Monitor, Tablet, Mobile: Smartphone }
type Props = {
  mode: PreviewMode
  change: (mode: PreviewMode) => void
  reset: () => void
  full: boolean
  toggle: () => void
}

export default function PreviewToolbar({ mode, change, reset, full, toggle }: Props) {
  const Screen = full ? Minimize : Maximize
  const button = 'inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-blue-50 aria-pressed:bg-blue-100 aria-pressed:text-blue-900'
  return <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 p-2">
    <div role="group" aria-label="Preview size" className="mr-auto flex flex-wrap gap-1">
      {(Object.keys(modes) as PreviewMode[]).map(size => {
        const Icon = modes[size]
        return <button key={size} aria-pressed={mode === size} className={button}
          onClick={() => change(size)}><Icon size={16} />{size}</button>
      })}
    </div>
    <button className={button} onClick={reset}><RotateCcw size={15} />Reset sample data</button>
    <button className={button} onClick={toggle}><Screen size={15} />{full ? 'Exit full screen' : 'Full screen'}</button>
  </div>
}
