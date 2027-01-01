import { defaultMaterial } from './materialProfiles'
import { defaultRibs, ribError } from './ribSettings'
import { ribPlanes } from './ribPlacement'
import { ribSection } from './ribGeometry'
import { ring } from './ribOffsets'
import { cutSlots, pairRibs } from './ribSlots'
import { validateFrame } from './ribValidation'
import { groupRibs, measureRib } from './ribPatterns'
import { generateGussets } from './gussetGeneration'
import type { GussetSet, Rib, RibSet, Sculpture, TabSession } from './types'

export function generateRibs(model:Sculpture,tabs:TabSession,supports?:GussetSet):RibSet {
  const s = tabs.ribs ?? defaultRibs
  const result:RibSet = {items:[],patterns:[],removed:[]}
  if (!s.enabled) return result
  const skin = (tabs.material ?? defaultMaterial).thickness
  result.error = ribError(s)
  if (!(skin > 0 && Number.isFinite(skin))) result.error = 'Check material thickness in Flat Panels.'
  if (result.error) return result
  const {planes,removed} = ribPlanes(model,s,skin)
  result.removed = removed
  const convex = !model.joints.some(j => j.intendedAngle > 180.000001)
  for (const plane of planes) {
    const rib:Rib = {...plane,paths:[],slots:[],issues:[],warnings:[],panels:[],width:0,height:0,area:0,perimeter:0}
    result.items.push(rib)
    try {
      const {panels,path} = ribSection(model,plane,skin+s.clearance,convex)
      rib.panels = panels
      rib.paths = s.style === 'Ring' ? ring(path,s.ringWidth) : [path]
      if (s.style === 'Ring' && s.ringWidth < plane.thickness) rib.issues.push('Ring width is less than stock thickness.')
    } catch (error) {
      rib.issues.push(error instanceof Error ? error.message : 'Invalid section.')
    }
  }
  try {
    const active = result.items.filter(r => r.paths.length)
    for (let i=0;i<active.length;i++) for (const b of active.slice(i+1)) pairRibs(active[i],b,s)
    for (const r of active) { cutSlots(r); measureRib(r) }
    const gussets = supports ?? generateGussets(model,tabs)
    if (gussets.error) result.error = gussets.error
    validateFrame(active,gussets.items)
    result.patterns = groupRibs(active)
  } catch (e) {
    result.error = e instanceof Error ? e.message : 'Unable to verify the frame.'
  }
  return result
}
