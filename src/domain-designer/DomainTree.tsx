import { Box, ChevronDown, ChevronRight, Layers, Network } from 'lucide-react'
import type { Model } from './types'

type Props = {
  project: Model
  models: Model[]
  selected: Model
  collapsed: string[]
  toggle: (id: string) => void
  select: (model: Model) => void
}

export default function DomainTree({ project, models, selected, collapsed, toggle, select }: Props) {
  function entry(model: Model) {
    const Icon = model.kind === 'project' ? Network : model.kind === 'domain' ? Layers : Box
    return (
      <button type="button" title={model.name} aria-current={model.id === selected.id ? 'true' : undefined}
        onClick={() => select(model)}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 aria-current:bg-blue-100 aria-current:font-semibold aria-current:text-blue-900">
        <Icon size={16} className="shrink-0" /><span className="truncate">{model.name}</span>
      </button>
    )
  }
  const domains = models.filter(item => item.parentId === project.id)
  return (
    <nav aria-label="Project hierarchy" className="rounded-xl border border-slate-200 bg-white p-3 lg:max-h-[65dvh] lg:overflow-y-auto">
      <h2 className="mb-3 px-2 pt-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">Project hierarchy</h2>
      <div className="flex">{entry(project)}</div>
      {!domains.length && <p className="p-2 text-sm text-slate-500">No domains yet.</p>}
      {domains.map(domain => {
        const contexts = models.filter(item => item.parentId === domain.id)
        const open = !collapsed.includes(domain.id)
        const Chevron = open ? ChevronDown : ChevronRight
        return (
          <div key={domain.id} className="mt-1">
            <div className="flex items-center">
              <button type="button" disabled={!contexts.length} aria-expanded={open && !!contexts.length}
                aria-label={(open ? 'Collapse ' : 'Expand ') + domain.name} onClick={() => toggle(domain.id)}
                className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:invisible"><Chevron size={16} /></button>
              {entry(domain)}
            </div>
            {open && contexts.length > 0 && <div className="ml-8 border-l border-slate-200 pl-2">
              {contexts.map(context => <div className="flex" key={context.id}>{entry(context)}</div>)}
            </div>}
          </div>
        )
      })}
    </nav>
  )
}
