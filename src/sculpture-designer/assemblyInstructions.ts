import type { AssemblyOperation } from './types'

export function describeStep({id,rib,gusset,panel,connection,owner,warning}:AssemblyOperation) {
  if (rib) return {title:'Position rib '+id,instructions:[
    'Align the rib on '+['X','Y','Z'][rib.axis]+' at '+rib.station.toFixed(2)+' mm.',
    ...rib.slots.map(slot => 'Match the slot for '+slot.mate+' ('+slot.width.toFixed(2)+' mm wide).')
  ]}
  if (gusset) return {title:'Install gusset '+id,instructions:[
    'Fit against '+gusset.edge.panels.map(p => p.id).join(' and ')+' on '+gusset.edge.id+'.',
    'Measure '+gusset.station.toFixed(2)+' mm from '+gusset.edge.start.id+'. Check the '+gusset.geometry.angle.toFixed(2)+'° angle.'
  ]}
  if (!connection?.instruction) return {title:'Start with '+id,instructions:['Position the base panel with its outer face outward.']}
  const {edge,instruction} = connection
  const others = edge.panels.filter(p => p.id!==id).map(p => p.id)
  const {direction,foldDegrees,interiorDegrees} = instruction
  return {title:panel ? 'Attach '+id+' to '+others[0] : 'Close seam '+id,instructions:[
    'Align '+edge.id+' ('+edge.start.id+'–'+edge.end.id+')'+(panel ? '.' : ' between '+others.join(' and ')+'.'),
    owner && warning ? 'Correct the tab in Flat Panels before joining.' :
      owner ? 'Apply adhesive to the tab on '+owner+'.' : 'No glue tab assigned. Check the joining method.',
    direction==='Flat' ? 'Keep the panels coplanar.' : direction+' fold '+Math.abs(foldDegrees).toFixed(2)+'°.',
    'Interior angle '+interiorDegrees.toFixed(2)+'°.'
  ]}
}
