import type { AssemblyGraph, AssemblyStep } from './types'

export function planWarnings(graph:AssemblyGraph,steps:AssemblyStep[],supports:string[]) {
  const warnings:string[] = []
  const placed = new Set<string>(), seams = new Set<string>()
  for (const step of steps) {
    if (placed.has(step.id)) warnings.push('Repeated operation '+step.id)
    for (const id of step.requires) if (!placed.has(id)) warnings.push(step.id+' requires '+id+' first.')
    if (step.warning) warnings.push(step.id+' · '+step.warning)
    placed.add(step.id)
    if (step.connection && !step.gusset) {
      const id = step.connection.edge.id
      if (seams.has(id)) warnings.push('Repeated seam '+id)
      seams.add(id)
    }
  }
  for (const g of graph.groups) for (const p of g.panels) if (!placed.has(p.id)) warnings.push('Missing panel '+p.id)
  for (const id of supports) if (!placed.has(id)) warnings.push('Unresolved support '+id)
  for (const c of graph.connections) {
    if (!c.instruction) warnings.push(c.edge.id+(c.kind==='Boundary' ? ' · Open boundary' : ' · Missing joint'))
    else if (!seams.has(c.edge.id)) warnings.push('Unresolved seam '+c.edge.id)
  }
  return warnings
}
