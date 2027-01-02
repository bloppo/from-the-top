import type { LaserCutSettings } from './types'

export const defaultLaser:LaserCutSettings = {
  compensate:false,kerf:0,exterior:true,interior:true,folds:true,panelIds:false,edgeIds:false,reference:false
}
export const laserKeys = Object.keys(defaultLaser) as (keyof LaserCutSettings)[]

export function laserError(s:LaserCutSettings) {
  if (!s || laserKeys.some(k => k!=='kerf' && typeof s[k]!=='boolean')) return 'Invalid laser settings.'
  if (!Number.isFinite(s.kerf) || s.kerf<0 || (s.compensate && !s.kerf))
    return 'Enter a positive measured kerf in mm before applying compensation.'
  if (!(s.exterior || s.interior || s.folds || s.panelIds || s.edgeIds)) return 'Select at least one fabrication operation.'
}
