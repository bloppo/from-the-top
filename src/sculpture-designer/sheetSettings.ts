import type { NestingSettings } from './types'

export const sizes = {'600 × 900':[600,900],A4:[210,297],'US Letter':[215.9,279.4],'4 × 8 ft':[1219.2,2438.4]}
export const defaultSheet:NestingSettings = {width:600,height:900,margin:10,gap:3,grainLocked:false,stock:'All parts'}

export function sheetError(s:NestingSettings) {
  if (!s || ![s.width,s.height,s.margin,s.gap].every(Number.isFinite) ||
    Math.min(s.width,s.height) <= 2*s.margin || Math.max(s.width,s.height)>10000 ||
    s.margin<0 || s.gap<0 || s.gap>10000 || typeof s.grainLocked!=='boolean' ||
    !['All parts','Panels','Gussets','Ribs'].includes(s.stock))
    return 'Use positive stock dimensions up to 10,000 mm, with room for both margins and a nonnegative gap up to 10,000 mm.'
}
