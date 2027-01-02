import { tabOwner } from './tabAssignment'
import type { AssemblyGraph, AssemblyOperation, Gusset, Rib, TabSession } from './types'

export function sequenceParts(graph:AssemblyGraph,start:string,tabs:TabSession,ribs:Rib[],gussets:Gusset[]) {
  const operations:AssemblyOperation[] = ribs.map(rib => ({
    rib,id:rib.id,stage:'Internal frame',warning:[...rib.issues,...rib.warnings].join(' ')
  }))
  const supports = new Map<string,Gusset[]>()
  for (const g of gussets) {
    const list = supports.get(g.edge.id) ?? []
    list.push(g)
    supports.set(g.edge.id,list)
  }
  const placed = new Set<string>()
  const groups = [...graph.groups]
  const first = groups.findIndex(group => group.panels.some(p => p.id===start))
  if (first>0) groups.unshift(...groups.splice(first,1))
  for (const {id:stage,panels} of groups) {
    const root = panels.find(p => p.id===start) ?? panels[0]
    const queue = [root]
    const seen = new Set([root.id])
    // Only traverse usable joints. Restart disconnected islands and flag the break.
    for (const seed of [root,...panels]) {
      if (placed.has(seed.id)) continue
      queue.length = 0
      queue.push(seed)
      seen.add(seed.id)
      for (const panel of queue) {
        const joins = []
        for (const {edge} of panel.boundary) {
          const connection = graph.byEdge.get(edge.id)
          if (!connection?.instruction) continue
          const other = edge.panels.find(p => p!==panel)!
          if (placed.has(other.id)) joins.push({connection,owner:tabOwner(connection,tabs)})
          else if (!seen.has(other.id)) {
            seen.add(other.id)
            queue.push(other)
          }
        }
        // Prefer an accessible tab on the incoming panel for the first attachment.
        joins.sort((a,b) => Number(b.owner===panel.id)-Number(a.owner===panel.id))
        const warning = !joins.length && panel!==root ? 'No usable joint to the previous panels. Start a separate section.' : undefined
        operations.push({id:panel.id,stage,panel,...joins[0],warning})
        placed.add(panel.id)
        for (const join of joins.slice(1)) operations.push({id:join.connection.edge.id,stage,...join})
        for (const {connection} of joins) {
          for (const gusset of supports.get(connection.edge.id) ?? []) {
            operations.push({id:gusset.id,stage,gusset,connection,warning:gusset.error || gusset.warning})
          }
        }
      }
    }
  }
  return operations
}
