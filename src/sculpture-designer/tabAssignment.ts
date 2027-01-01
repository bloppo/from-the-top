import type { AssemblyConnection, TabSession } from './types'

export const defaultTabs:TabSession = {
  settings:{enabled:false,shape:'Trapezoidal',depth:10,clearance:2,taper:30,foldLines:true,dimensions:true},
  overrides:{}
}

export function checkAssignments(model:import('./types').Sculpture,tabs:TabSession) {
  if (!Object.keys(tabs.overrides).length) return
  const joints = new Map(model.joints.map(j => [j.edge.id,j.edge]))
  for (const [id,{owner}] of Object.entries(tabs.overrides)) {
    const edge = joints.get(id)
    if (!edge || (owner != null && !edge.panels.some(p => p.id === owner))) {
      throw new Error('Invalid tab assignment for '+id)
    }
  }
}

export function tabOwner(connection:AssemblyConnection, session:TabSession) {
  if (!session.settings.enabled || !connection.instruction) return
  const {edge} = connection
  const owner = session.overrides[edge.id]?.owner
  if (owner === null) return
  return edge.panels.find(p => p.id === owner)?.id ?? edge.panels[0].id
}
