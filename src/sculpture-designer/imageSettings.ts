import type { ImageGenerationSettings, ImageMetadata } from './types'
import { defaultSilhouette, silhouetteError } from './silhouetteSettings'

export const defaultImageSettings:ImageGenerationSettings = {
  width:200,depth:30,baseThickness:5,resolution:32,smoothing:1,invert:false
}

export function reliefGrid(width:number,height:number,resolution:number) {
  const longest = Math.max(width,height)
  const samples = (pixels:number) => Math.max(2,Math.round(resolution*pixels/longest))
  return {columns:samples(width),rows:samples(height)}
}

export function imageSettingsError(metadata:ImageMetadata) {
  const {widthPixels:w,heightPixels:h} = metadata ?? {}
  if (!Number.isInteger(w) || !Number.isInteger(h) ||
      w<1 || h<1 || w*h>40000000) return 'Choose an image up to 40 megapixels.'
  if (metadata.method==='Silhouette') return silhouetteError(metadata.settings)
  if (metadata.method!=='Relief') return 'Unknown image method.'
  const s = metadata.settings
  if (!s || ![s.width,s.depth,s.baseThickness,s.width*h/w].every(v => Number.isFinite(v) && v>=.01 && v<=1e6)
    || s.depth+s.baseThickness>1e6) return 'Use dimensions between 0.01 and 1,000,000 mm including the backing.'
  if (!Number.isInteger(s.resolution) || s.resolution<2 || s.resolution>68)
    return 'Resolution must be a whole number from 2 to 68.'
  if (!Number.isInteger(s.smoothing) || s.smoothing<0 || s.smoothing>10 || typeof s.invert!=='boolean')
    return 'Use 0 to 10 smoothing passes and a valid inversion setting.'
}

export function imageKey(m?:ImageMetadata) {
  if (!m) return ''
  if (m.method==='Silhouette') {
    const settings = m.settings
    return JSON.stringify([m.method,m.widthPixels,m.heightPixels,
      ...Object.keys(defaultSilhouette).map(k => settings[k as keyof typeof settings])])
  }
  const settings = m.settings
  return JSON.stringify([m.method,m.widthPixels,m.heightPixels,
    ...Object.keys(defaultImageSettings).map(k => settings[k as keyof ImageGenerationSettings])])
}
