import type { GussetSettings } from './types'

export const defaultGussets:GussetSettings = {
  enabled:false,shape:'Triangular',contact:20,count:1,clearance:10,relief:1,
  inherit:true,thickness:1.5,labels:true,overrides:{}
}

export function gussetError(s:GussetSettings) {
  if (!s || !['Triangular','Truncated'].includes(s.shape) ||
      ![s.enabled,s.inherit,s.labels].every(v => typeof v === 'boolean')) return 'Invalid gusset settings.'
  if (!Number.isInteger(s.count) || s.count < 1 || s.count > 8) return 'Choose 1 to 8 gussets per edge.'
  if (![s.contact,s.clearance,s.relief,s.thickness].every(n => Number.isFinite(n) && n >= 0 && n <= 1e6) ||
      !s.contact || !s.thickness) return 'Enter positive contact and thickness, and nonnegative relief and clearance.'
  if (!s.overrides || typeof s.overrides !== 'object' || Array.isArray(s.overrides) ||
      Object.entries(s.overrides).some(([id,n]) => !/^G(?:0[1-9]|[1-9]\d{1,4})-[1-8]$/.test(id) ||
        (n !== null && (!Number.isFinite(n) || n < 0 || n > 1e6)))) return 'Invalid gusset station.'
}

export function gussetKey(s = defaultGussets) {
  return [s.enabled,s.shape,s.contact,s.count,s.clearance,s.relief,s.inherit,s.thickness,s.labels,
    Object.keys(s.overrides).sort().map(id => [id,s.overrides[id]])]
}
