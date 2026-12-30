import { graphlib, layout } from '@dagrejs/dagre'
import type { Model, Table } from './types'

export const width = 292
export const height = (table: Table) => 80 + table.columns.length * 40

export function owners(model: Model) {
  return new Map(model.tables.flatMap(table => table.columns.map(column => [column.id, table.id] as const)))
}

export function arrange(model: Model): Model {
  const graph = new graphlib.Graph()
  graph.setGraph({ rankdir: 'LR', ranksep: 120, nodesep: 64, marginx: 32, marginy: 32 })
  graph.setDefaultEdgeLabel(() => ({}))
  const index = owners(model)
  for (const table of model.tables) graph.setNode(table.id, { width, height: height(table) })
  for (const link of model.relationships) graph.setEdge(index.get(link.source)!, index.get(link.target)!)
  layout(graph)
  return { ...model, tables: model.tables.map(table => {
    const point = graph.node(table.id)
    return { ...table, x: point.x - width / 2, y: point.y - height(table) / 2 }
  }) }
}
