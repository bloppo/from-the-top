import type { AssemblyConnection, AssemblyGraph, AssemblyGroup, Panel, Sculpture } from './types'

export const foldColors = {
  Mountain:'#2563eb', Valley:'#f97316', Flat:'#16a34a', Boundary:'#ef4444', Missing:'#c026d3'
}

export function buildAssemblyGraph(model:Sculpture): AssemblyGraph {
  const groups: AssemblyGroup[] = []
  const membership = new Map<Panel,AssemblyGroup>()
  // Iterative traversal also handles long, narrow strips without recursion.
  for (const start of model.panels) {
    if (membership.has(start)) continue
    const group = {id:'G'+String(groups.length+1).padStart(2,'0'),panels:[start]}
    groups.push(group)
    membership.set(start,group)
    for (const panel of group.panels) {
      for (const {edge} of panel.boundary) {
        if (edge.panels.length !== 2) continue
        for (const other of edge.panels) {
          if (membership.has(other)) continue
          membership.set(other,group)
          group.panels.push(other)
        }
      }
    }
  }
  const joints = new Map(model.joints.map(j => [j.edge,j]))
  const connections = model.edges.map((edge):AssemblyConnection => {
    const [a,b] = edge.panels
    const group = membership.get(a)!
    if (edge.panels.length === 1) return {edge,group,kind:'Boundary'}
    const joint = joints.get(edge)
    if (!joint || edge.panels.length !== 2 || a === b || !Number.isFinite(joint.intendedAngle) ||
        !edge.panels.every(p => p.boundary.some(item => item.edge === edge))) {
      return {edge,group,kind:'Missing'}
    }
    return {edge,group,kind:joint.fold,instruction:{
      direction:joint.fold,interiorDegrees:joint.intendedAngle,foldDegrees:180-joint.intendedAngle
    }}
  })
  return {groups,connections,byEdge:new Map(connections.map(c => [c.edge.id,c]))}
}
