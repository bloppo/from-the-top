import type { RibSettings } from './types'

export const defaultRibs:RibSettings = {
  enabled:false,style:'Solid',horizontal:1,vertical:1,transverse:0,ringWidth:15,
  inherit:true,thickness:1.5,clearance:0.5,slotClearance:0.2,automaticSlots:true,labels:true,overrides:{}
}

export function ribError(s:RibSettings) {
  if (!s || !['Solid','Ring','Interlocking'].includes(s.style) ||
      ![s.enabled,s.inherit,s.automaticSlots,s.labels].every(b => typeof b === 'boolean')) return 'Invalid rib settings.'
  if (![s.horizontal,s.vertical,s.transverse].every(n => Number.isInteger(n) && n >= 0 && n <= 24)) {
    return 'Choose 0 to 24 ribs per orientation.'
  }
  if (![s.ringWidth,s.thickness,s.clearance,s.slotClearance].every(n => Number.isFinite(n) && n >= 0 && n <= 1e6) ||
      !s.thickness || !s.ringWidth) return 'Enter positive thickness and ring width, and nonnegative clearances.'
  if (!s.overrides || typeof s.overrides !== 'object' || Array.isArray(s.overrides) ||
      Object.entries(s.overrides).some(([id,n]) => !/^R[HVT](0[1-9]|1\d|2[0-4])$/.test(id) ||
        (n !== null && (!Number.isFinite(n) || Math.abs(n) > 1e9)))) return 'Invalid rib position.'
}

export function ribKey(s = defaultRibs) {
  return [s.enabled,s.style,s.horizontal,s.vertical,s.transverse,s.ringWidth,s.inherit,s.thickness,s.clearance,
    s.slotClearance,s.automaticSlots,s.labels,Object.keys(s.overrides).sort().map(k => [k,s.overrides[k]])]
}
