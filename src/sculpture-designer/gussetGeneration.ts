import { defaultMaterial } from './materialProfiles'
import { defaultGussets, gussetError } from './gussetSettings'
import { gussetGeometry } from './gussetGeometry'
import { automaticStation, placeGusset } from './gussetPlacement'
import { checkInterference, fitError } from './gussetValidation'
import { groupGussets } from './gussetPatterns'
import type { Gusset, GussetSet, Sculpture, TabSession } from './types'

export function generateGussets(model:Sculpture,tabs:TabSession):GussetSet {
  const s = tabs.gussets ?? defaultGussets
  const result:GussetSet = {items:[],removed:[],concave:[],patterns:[]}
  if (!s.enabled) return result
  const skin = (tabs.material ?? defaultMaterial).thickness
  const thickness = s.inherit ? skin : s.thickness
  result.error = gussetError(s)
  if (!(skin > 0 && Number.isFinite(skin))) result.error = 'Check material thickness in Flat Panels.'
  if (result.error) return result
  for (const {edge,intendedAngle:angle,fold} of model.joints) {
    if (fold === 'Flat' || Math.abs(angle-180) < 1e-6) continue
    if (!(angle > 0 && angle < 180)) { result.concave.push(edge.id); continue }
    const geometry = gussetGeometry(angle,s)
    for (let slot=1;slot<=s.count;slot++) {
      const id = 'G'+edge.id.slice(1)+'-'+slot
      const manual = s.overrides[id]
      if (manual === null) { result.removed.push(id); continue }
      const station = manual ?? automaticStation(edge,slot,s.count)
      const points = placeGusset(edge,geometry,station,thickness,skin)
      const g:Gusset = {id,edge,geometry,station,thickness,points}
      g.error = fitError(g,s.clearance)
      result.items.push(g)
    }
  }
  checkInterference(result.items,model.panels,skin)
  result.patterns = groupGussets(result.items)
  return result
}
