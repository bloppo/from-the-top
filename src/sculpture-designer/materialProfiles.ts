import type { MaterialProfile } from './types'

// Editable starting estimates. Measure a sample from the actual stock.
export const profiles = {
  Cardstock:[0.3,0.3,0.4], Cardboard:[1.5,1.5,0.4], 'Corrugated cardboard':[3,3,0.4],
  Aluminum:[1,1,0.4], 'Mild steel':[1.5,1.5,0.4], 'Stainless steel':[1,1.5,0.4], Custom:[1,1,0.4]
}

export const defaultMaterial:MaterialProfile = {
  name:'Cardboard',thickness:1.5,radius:1.5,kFactor:0.4,correction:0,reference:'Outside',
  enabled:false,showOriginal:true,showCompensated:true
}

export function preset(name:keyof typeof profiles,current:MaterialProfile):MaterialProfile {
  if (name === 'Custom') return {...current,name}
  const [thickness,radius,kFactor] = profiles[name]
  return {...current,name,thickness,radius,kFactor,correction:0}
}
