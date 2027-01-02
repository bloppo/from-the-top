import { binaryMask } from './binaryMask'
import { traceRegions } from './contourExtraction'
import { cleanRegions } from './contourSimplification'
import { extrusionGeometry } from './extrusionGeometry'
import { imageSettingsError } from './imageSettings'
import { imageResult } from './imageGeneration'
import type { ImageSource } from './imageLoader'
import type { ImageMetadata, SilhouetteSettings } from './types'

export function generateSilhouette(source:ImageSource,settings:SilhouetteSettings,mask=binaryMask(source,settings)) {
  const {widthPixels,heightPixels,width,height} = source
  const generation:ImageMetadata = {method:'Silhouette',widthPixels,heightPixels,settings}
  const error = imageSettingsError(generation)
  if (error) throw new Error(error)
  const regions = cleanRegions(traceRegions(mask),settings,heightPixels*width/(widthPixels*height))
  const geometry = extrusionGeometry(regions,settings.depth)
  return {...imageResult(source,generation,geometry),regions}
}
