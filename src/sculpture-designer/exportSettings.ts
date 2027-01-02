import { defaultLaser, laserError, laserKeys } from './laserSettings'
import { defaultSheet, sheetError } from './sheetSettings'
import { materialError } from './compensationValidation'
import { defaultMaterial } from './materialProfiles'
import { ribError, ribKey } from './ribSettings'
import { gussetError, gussetKey } from './gussetSettings'
import { defaultTabs } from './tabAssignment'
import type { ExportSettings, FabricationSettings, TabDimensions } from './types'

export const papers = {'US Letter':[215.9,279.4],'US Legal':[215.9,355.6],A4:[210,297],A3:[297,420]}
export const scopes = ['Selected panel','Selected pattern','All unique patterns','All panels','Selected gusset','All gussets','Unique gusset patterns','Selected rib','All ribs','Unique rib patterns','Complete fabrication set'] as const
export const orientations = ['Automatic','Portrait','Landscape'] as const
export const defaultOutput:ExportSettings = {
  scope:'Selected panel',paper:'US Letter',orientation:'Automatic',margin:10,
  calibration:true,panelIds:true,edgeIds:true,foldLines:true,dimensions:false
}
export const defaults:FabricationSettings = {tabs:defaultTabs,output:defaultOutput}

function validSize(d:TabDimensions) {
  return d && ['Rectangular','Trapezoidal'].includes(d.shape) &&
    [d.depth,d.clearance,d.taper].every(Number.isFinite) && d.depth > 0 && d.clearance >= 0 && d.taper >= 0 && d.taper < 90
}

export function settingsError(value:FabricationSettings) {
  const o = value?.output, s = value?.tabs?.settings, overrides = value?.tabs?.overrides
  if (!o || !Object.hasOwn(papers,o.paper) || !orientations.includes(o.orientation) || !scopes.includes(o.scope) ||
      !Number.isFinite(o.margin) || o.margin < 0 || o.margin > 70 ||
      ![o.panelIds,o.edgeIds,o.dimensions,o.foldLines,o.calibration].every(v => typeof v === 'boolean')) {
    return 'Check print settings. Margins must be between 0 and 70 mm.'
  }
  if (value.laser !== undefined && laserError(value.laser)) return laserError(value.laser)
  if (value.sheet !== undefined && sheetError(value.sheet)) return sheetError(value.sheet)
  if (value.tabs?.ribs !== undefined) {
    const error = ribError(value.tabs.ribs)
    if (error) return error
  }
  if (value.tabs?.gussets !== undefined) {
    const error = gussetError(value.tabs.gussets)
    if (error) return error
  }
  if (value.tabs?.material !== undefined) {
    const error = materialError(value.tabs.material)
    if (error) return error
  }
  if (!validSize(s) || ![s.enabled,s.foldLines,s.dimensions].every(v => typeof v === 'boolean') ||
      !overrides || typeof overrides !== 'object' || Array.isArray(overrides) ||
      Object.entries(overrides).some(([id,a]) => !/^E\d{2,5}$/.test(id) || !a || typeof a !== 'object' ||
        (a.owner != null && !/^P\d{2,5}$/.test(a.owner)) || (a.dimensions !== undefined && !validSize(a.dimensions)))) {
    return 'Check tab dimensions and overrides in Flat Panels.'
  }
}

export function preferences(value?:FabricationSettings) {
  if (value === undefined) return defaults
  const error = settingsError(value)
  if (error) throw new Error(error)
  return value
}

// Compare normalized data independently of the order in which overrides were edited.
export function settingsKey(value:FabricationSettings = defaults) {
  const {tabs,output} = value
  const {depth,clearance,taper,shape,enabled,foldLines,dimensions} = tabs.settings
  const material = tabs.material ?? defaultMaterial
  const sheet = value.sheet ?? defaultSheet
  return JSON.stringify([laserKeys.map(k => (value.laser ?? defaultLaser)[k]),Object.keys(defaultSheet).map(k => sheet[k as keyof typeof sheet]),ribKey(tabs.ribs),gussetKey(tabs.gussets),Object.keys(defaultMaterial).map(k => material[k as keyof typeof material]),
    Object.keys(defaultOutput).map(k => output[k as keyof ExportSettings]),
    depth,clearance,taper,shape,enabled,foldLines,dimensions,
    Object.keys(tabs.overrides).sort().map(id => {
      const {owner,dimensions:d} = tabs.overrides[id]
      return [id,owner === undefined ? 'auto' : owner,d && [d.depth,d.clearance,d.taper,d.shape]]
    })])
}
