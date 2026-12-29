import { useEffect, useMemo, useState } from 'react'
import type { ComponentProps } from 'react'
import { Background, Controls, MarkerType, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { loadLayout, saveLayout } from './api'
import { arrange, height, width } from './diagramLayout'
import { canLink, diagramModel } from './diagramModel'
import DiagramNode from './DiagramNode'
import type { Card } from './DiagramNode'
import DiagramToolbar from './DiagramToolbar'
import DiagramInspector from './DiagramInspector'
import type ModelDetails from './ModelDetails'
import type { Kind, Point, View } from './types'

const fitOptions = { padding: 0.22, maxZoom: 1 }
const nodeTypes = { card: DiagramNode }
type Props = ComponentProps<typeof ModelDetails> & { project: string; view: View }
type Positions = Record<string, Point>

function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter(i => i !== item) : [...items, item]
}

function Canvas(props: Props) {
  const { project, models, view, canUpdate, selected, select, setEditor } = props
  const [hidden, setHidden] = useState<Kind[]>([])
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [positions, setPositions] = useState<Positions>({})
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'saving' | 'saved' | 'dirty'>('loading')
  const [error, setError] = useState('')
  const [inspect, setInspect] = useState(false)
  const { fitView } = useReactFlow()
  const graph = useMemo(() => diagramModel(models, project, view), [models, project, view])
  const defaults = useMemo(() => arrange(graph), [graph])
  const byId = new Map(graph.items.map(m => [m.id, m]))
  const busy = status === 'saving' || status === 'loading' || status === 'failed'
  const loading = status === 'loading'

  useEffect(() => {
    const controller = new AbortController()
    loadLayout(project, view, controller.signal).then(points => {
      if (controller.signal.aborted) return
      setPositions(Object.fromEntries(points.map(({ id, x, y }) => [id, { x, y }])))
      setStatus('ready')
    }).catch(() => {
      if (!controller.signal.aborted) {
        setStatus('failed')
        setError('Could not load saved positions. Reopen this diagram to retry.')
      }
    })
    return () => controller.abort()
  }, [project, view])

  const nodes: Card[] = graph.items.filter(m => !hidden.includes(m.kind) && !collapsed.includes(m.parentId)).map(model => {
    const parent = models.find(m => m.id === model.parentId)
    const fields = models.filter(m => m.parentId === model.id && (m.kind === 'attribute' || m.kind === 'parameter'))
    return {
      id: model.id, type: 'card', width, height, position: positions[model.id] ?? defaults[model.id],
      ariaLabel: model.name,
      data: {
        model, view, active: inspect && selected.id === model.id, collapsed: collapsed.includes(model.id),
        toggle: () => setCollapsed(ids => toggle(ids, model.id)),
        subtitle: fields.length ? fields.map(f => f.name).join(', ') : parent?.name ?? '',
      },
    }
  })
  const visible = new Set(nodes.map(n => n.id))
  const edges = graph.edges.filter(e => visible.has(e.source) && visible.has(e.target)).map(e => ({
    ...e, label: e.ownership && e.label === 'Owns' ? '' : e.label, markerEnd: { type: MarkerType.ArrowClosed }, labelStyle: { fontSize: 11, fill: '#334155' },
    style: { stroke: e.ownership ? '#94a3b8' : '#2563eb', strokeDasharray: e.ownership ? '5 4' : undefined },
  }))

  const count = nodes.length
  useEffect(() => {
    if (!loading && count) {
      const frame = requestAnimationFrame(() => { void fitView(fitOptions) })
      return () => cancelAnimationFrame(frame)
    }
  }, [loading, count, fitView])

  function autoArrange() {
    const layout = arrange({ items: graph.items.filter(m => visible.has(m.id)), edges })
    setPositions(old => ({ ...old, ...layout }))
    setStatus('dirty')
    requestAnimationFrame(() => { void fitView(fitOptions) })
  }

  async function save() {
    setStatus('saving')
    setError('')
    try {
      await saveLayout(project, view, graph.items.map(({ id }) => ({ id, ...(positions[id] ?? defaults[id]) })))
      setStatus('saved')
    } catch (err) {
      setStatus('dirty')
      setError(err instanceof Error ? err.message : 'Unable to save layout.')
    }
  }

  return <div className={'grid min-w-0 gap-3 ' + (inspect ? 'lg:grid-cols-[minmax(0,1fr)_minmax(320px,34%)]' : '')}>
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <DiagramToolbar view={view} hidden={hidden} toggle={kind => {
        if (kind === 'aggregate') setCollapsed([])
        setHidden(values => toggle(values, kind))
      }}
        arrange={autoArrange} save={canUpdate ? save : undefined} busy={busy || !count} />
      <div className="h-[60vh] min-h-96">
        {loading || !count ? <div className="grid h-full place-items-center text-sm text-slate-600">
          {loading ? 'Loading diagram…' : graph.items.length ? 'Enable a component type or expand an aggregate.' : 'Add records in Hierarchy to populate this view.'}
        </div> : <ReactFlow<Card> nodes={nodes} edges={edges} nodeTypes={nodeTypes}
          fitView fitViewOptions={fitOptions} minZoom={0.1} maxZoom={2} deleteKeyCode={null} nodesDraggable={!busy}
          nodesConnectable={canUpdate && view !== 'domain'} edgesReconnectable={false}
          onNodeClick={(_, node) => { select(node.data.model); setInspect(true) }}
          onPaneClick={() => setInspect(false)}
          onNodesChange={changes => {
            const moved: Positions = {}
            for (const change of changes) {
              if (change.type === 'position' && change.position) moved[change.id] = change.position
            }
            if (!busy && Object.keys(moved).length) {
              setPositions(old => ({ ...old, ...moved }))
              setStatus('dirty')
            }
          }}
          isValidConnection={({ source, target }) => {
            const from = byId.get(source), to = byId.get(target)
            return !!from && !!to && canLink(models, from, to)
          }}
          onConnect={({ source, target }) => {
            const model = byId.get(source)
            if (canUpdate && model) setEditor({ action: 'edit', model: { ...model, links: [...(model.links ?? []), target] } })
          }}>
          <Background gap={20} color="#cbd5e1" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable style={{ width: 144, height: 92 }} nodeColor="#93c5fd" />
        </ReactFlow>}
      </div>
      <div className="border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
        {error ? <span role="alert">{error}</span> : <span role="status">
          {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Layout saved.' :
            status === 'dirty' && canUpdate ? 'Unsaved layout. Save before switching views.' :
            !canUpdate ? 'Read only. Position changes are temporary.' :
            view === 'domain' ? 'Select a card to inspect it. Drag to reposition.' :
            'Drag from a blue handle to another card to propose a link.'}
        </span>}
      </div>
    </section>
    {inspect && <DiagramInspector {...props} close={() => setInspect(false)} />}
  </div>
}

export default function DiagramCanvas(props: Props) {
  return <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>
}
