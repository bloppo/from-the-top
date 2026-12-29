import { labels } from './types'
import type { Kind, View } from './types'
import { visibleKinds } from './diagramModel'

type Props = {
  view: View
  hidden: Kind[]
  toggle: (kind: Kind) => void
  arrange: () => void
  save?: () => void
  busy: boolean
}

export default function DiagramToolbar({ view, hidden, toggle, arrange, save, busy }: Props) {
  return <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white p-3 text-xs">
    {visibleKinds[view].map(kind => <button key={kind} aria-pressed={!hidden.includes(kind)}
      onClick={() => toggle(kind)}
      className="rounded-full border border-slate-200 px-2.5 py-1.5 text-slate-500 aria-pressed:border-blue-200 aria-pressed:bg-blue-50 aria-pressed:text-blue-900">
      {labels[kind]}
    </button>)}
    <button className="ml-auto rounded-md border px-3 py-2 font-medium" disabled={busy} onClick={arrange}>Auto arrange</button>
    {save && <button className="rounded-md bg-blue-700 px-3 py-2 font-medium text-white disabled:opacity-50"
      disabled={busy} onClick={save}>Save layout</button>}
  </div>
}
