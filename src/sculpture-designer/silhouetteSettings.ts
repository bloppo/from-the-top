import type { SilhouetteSettings } from './types'

export const defaultSilhouette:SilhouetteSettings = {
  width:200,depth:30,threshold:128,invert:false,channel:'Auto',smoothing:1,tolerance:1,
  preserveOpenings:true,removeSpecks:true,allRegions:false
}

export function silhouetteError(s:SilhouetteSettings) {
  if (!s || ![s.width,s.depth].every(v => Number.isFinite(v) && v>=.01 && v<=1e6))
    return 'Use dimensions between 0.01 and 1,000,000 mm.'
  if (!Number.isInteger(s.threshold) || s.threshold<0 || s.threshold>255 ||
      !['Auto','Brightness','Alpha'].includes(s.channel)) return 'Choose a channel and an integer threshold from 0 to 255.'
  if (!Number.isInteger(s.smoothing) || s.smoothing<0 || s.smoothing>5 ||
      !Number.isFinite(s.tolerance) || s.tolerance<0 || s.tolerance>=s.width)
    return 'Use 0–5 smoothing passes and a nonnegative tolerance smaller than the model width.'
  if (![s.invert,s.preserveOpenings,s.removeSpecks,s.allRegions].every(v => typeof v==='boolean'))
    return 'Invalid silhouette selection settings.'
}
