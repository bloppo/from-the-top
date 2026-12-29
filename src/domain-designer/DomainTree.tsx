import { Zap, Play, Bell, Shield, Boxes, Diamond, User, Box, ChevronDown, ChevronRight, Layers, Network } from 'lucide-react'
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
    const Icon = { project: Network, domain: Layers, context: Box, aggregate: Boxes,
      entity: User, valueObject: Diamond, attribute: Diamond, parameter: Diamond,
      command: Zap, behavior: Play, event: Bell, rule: Shield }[model.kind]
    return (
      <button type="button" title={model.name} aria-current={model.id === selected.id ? 'true' : undefined}
        onClick={() => select(model)}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 aria-current:bg-blue-100 aria-current:font-semibold aria-current:text-blue-900">
        <Icon size={16} className="shrink-0" /><span className="truncate">{model.name}</span>
      </button>
    )
  }
  function branch(model: Model) {
    const children = models.filter(m => m.parentId === model.id && m.kind !== 'attribute' && m.kind !== 'parameter')
    const open = !collapsed.includes(model.id)
    const Chevron = open ? ChevronDown : ChevronRight
    return <div key={model.id}>
      <div className="flex items-center">
        {!!children.length && <button type="button" aria-expanded={open}
          aria-label={(open ? 'Collapse ' : 'Expand ') + model.name} onClick={() => toggle(model.id)}
          className="rounded p-1 text-slate-600 hover:bg-slate-100"><Chevron size={16} /></button>}
        {entry(model)}
      </div>
      {open && !!children.length && <div className="ml-3 border-l border-slate-200 pl-1">{children.map(branch)}</div>}
    </div>
  }
  return (
    <nav aria-label="Project hierarchy" className="rounded-xl border border-slate-200 bg-white p-3 lg:max-h-[65dvh] lg:overflow-y-auto">
      <h2 className="mb-3 px-2 pt-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">Project hierarchy</h2>
      {branch(project)}
    </nav>
  )
}
