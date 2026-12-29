import { Handle, Position } from '@xyflow/react'
import type { Node, NodeProps } from '@xyflow/react'
import { Bell, Box, Boxes, ChevronDown, ChevronRight, Diamond, Play, Shield, User, Zap } from 'lucide-react'
import { labels } from './types'
import type { Model, View } from './types'

const styles = {
  context: [Box, 'bg-slate-100 text-slate-800 border-slate-400'],
  aggregate: [Boxes, 'bg-violet-100 text-violet-900 border-violet-400'],
  entity: [User, 'bg-blue-100 text-blue-900 border-blue-400'],
  valueObject: [Diamond, 'bg-teal-100 text-teal-900 border-teal-400'],
  command: [Zap, 'bg-sky-100 text-sky-900 border-sky-400'],
  behavior: [Play, 'bg-green-100 text-green-900 border-green-400'],
  rule: [Shield, 'bg-amber-100 text-amber-900 border-amber-400'],
  event: [Bell, 'bg-orange-100 text-orange-900 border-orange-400'],
} as const

export type Card = Node<{
  model: Model; subtitle: string; view: View; collapsed: boolean; toggle: () => void; active: boolean
}, 'card'>

export default function DiagramNode({ data, isConnectable }: NodeProps<Card>) {
  const { model, view, active, collapsed } = data
  const [Icon, colors] = styles[model.kind as keyof typeof styles]
  const Expand = collapsed ? ChevronRight : ChevronDown
  const source = view === 'contexts' || model.kind === 'command' || model.kind === 'behavior'
  return <div className={'h-full rounded-xl border bg-white shadow-sm ' + (active ? 'border-blue-700 ring-2 ring-blue-300' : 'border-slate-300')}>
    <Handle type="target" position={Position.Left} isConnectable={isConnectable && view !== 'domain' && !['command', 'aggregate'].includes(model.kind)} />
    <div className={'flex h-8 items-center gap-2 rounded-t-xl border-b px-3 text-xs font-semibold ' + colors}>
      <Icon size={15} />{model.rootFor ? 'Aggregate root' : labels[model.kind]}
      {model.kind === 'aggregate' && <button className="nodrag ml-auto rounded p-1 hover:bg-white"
        aria-label={(collapsed ? 'Expand ' : 'Collapse ') + model.name} aria-expanded={!collapsed}
        onClick={e => { e.stopPropagation(); data.toggle() }}><Expand size={16} /></button>}
    </div>
    <div className="truncate px-3 pt-1 text-sm font-semibold text-slate-900" title={model.name}>{model.name}</div>
    <div className="truncate px-3 text-xs text-slate-600" title={data.subtitle}>{data.subtitle}</div>
    <Handle type="source" position={Position.Right} isConnectable={isConnectable && source}
      style={isConnectable && source ? { background: '#2563eb', width: 12, height: 12 } : undefined} />
  </div>
}
