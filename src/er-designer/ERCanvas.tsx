import { useEffect, useState } from 'react'
import { useReactFlow } from '@xyflow/react'
import { Background, Controls, MiniMap, ReactFlow, type XYPosition } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import TableNode, { type Card } from './TableNode'
import { owners, width, height } from './erLayout'
import type { Model, Actions } from './types'

const nodeTypes = { table: TableNode }

type Focus = { id: string } | null

function FocusTable({ focus }: { focus: Focus }) {
  const { getNode, setCenter, viewportInitialized } = useReactFlow<Card>()
  useEffect(() => {
    const node = viewportInitialized && focus && getNode(focus.id)
    if (!node) return
    const table = node.data.table
    void setCenter(table.x + width / 2, table.y + height(table) / 2, { zoom: 1, duration: 250 })
  }, [focus, viewportInitialized, getNode, setCenter])
  return null
}

export default function ERCanvas({ model, actions, focus }: { model: Model, actions: Actions, focus: Focus }) {
  const [drag, setDrag] = useState<{ id: string, position: XYPosition } | null>(null)
  const index = owners(model)
  const nodes: Card[] = model.tables.map(table => ({
    id: table.id, type: 'table', width, height: height(table),
    data: { table, model, actions, focused: focus?.id === table.id },
    position: drag?.id === table.id ? drag.position : { x: table.x, y: table.y },
  }))
  const edges = model.relationships.map(link => ({
    id: link.id, source: index.get(link.source)!, target: index.get(link.target)!,
    sourceHandle: link.source, targetHandle: link.target, label: link.cardinality,
    style: { stroke: '#2563eb', strokeWidth: 2 }, labelStyle: { fontWeight: 700 },
    labelBgStyle: { fill: '#dbeafe' }, labelBgBorderRadius: 5,
  }))
  return <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ maxZoom: 1, padding: 0.18 }}
    nodesDraggable={actions.update} nodesConnectable={actions.create} elementsSelectable={false} deleteKeyCode={null}
    onNodeDrag={(_, node) => setDrag({ id: node.id, position: node.position })}
    onNodeDragStop={(_, node) => {
      setDrag(null)
      actions.save({ ...model, tables: model.tables.map(t => t.id === node.id ? { ...t, ...node.position } : t) })
    }}
    onConnect={({ sourceHandle, targetHandle }) => {
      if (sourceHandle && targetHandle) actions.edit({ kind: 'link', link: { id: '', source: sourceHandle, target: targetHandle, cardinality: '1:N' } })
    }}
    onEdgeClick={(_, edge) => {
      if (actions.update) actions.edit({ kind: 'link', link: model.relationships.find(l => l.id === edge.id)! })
    }}>
    <Background color="#cbd5e1" gap={20}/>
    <Controls showInteractive={false}/>
    <FocusTable focus={focus}/>
    <MiniMap pannable zoomable nodeColor="#93c5fd"/>
  </ReactFlow>
}
