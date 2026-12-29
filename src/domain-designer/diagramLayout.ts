import { graphlib, layout } from '@dagrejs/dagre'
import type { diagramModel } from './diagramModel'
import type { Point } from './types'

export const width = 216
export const height = 88

export function arrange({ items, edges }: ReturnType<typeof diagramModel>) {
  const graph = new graphlib.Graph()
  graph.setGraph({ rankdir: 'LR', ranksep: 136, nodesep: 32, marginx: 24, marginy: 24 })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const item of items) graph.setNode(item.id, { width, height })
  for (const edge of edges) graph.setEdge(edge.source, edge.target)
  if (items.length) layout(graph)
  const positions: Record<string, Point> = {}
  for (const item of items) {
    const { x, y } = graph.node(item.id)
    positions[item.id] = { x: x - width / 2, y: y - height / 2 }
  }
  return positions
}
