import type { AssemblyOperation } from './types'

export function prerequisites(operations:AssemblyOperation[]) {
  const seams = new Map<string,string>()
  const frame = new Map<string,string[]>()
  let previousRib:string|undefined
  return operations.map(op => {
    const requires:string[] = []
    if (op.rib) {
      if (previousRib) requires.push(previousRib)
      previousRib = op.id
      for (const id of op.rib.panels) {
        const ribs = frame.get(id) ?? []
        ribs.push(op.id)
        frame.set(id,ribs)
      }
    }
    if (op.panel) requires.push(...(frame.get(op.id) ?? []))
    if (op.connection) {
      const edge = op.connection.edge
      if (op.gusset) requires.push(seams.get(edge.id) ?? edge.id)
      else {
        for (const panel of edge.panels) if (panel.id!==op.id) requires.push(panel.id)
        seams.set(edge.id,op.id)
      }
    }
    return requires
  })
}
