import { generateRelief } from './imageGeneration'
import type { ImageSource } from './imageLoader'
import { generateSilhouette } from './silhouetteGeneration'
import { binaryMask, type BinaryMask } from './binaryMask'
import type { ImageGenerationSettings, SilhouetteSettings } from './types'

self.onmessage = ({data}:MessageEvent<{source:ImageSource,settings:ImageGenerationSettings,silhouette?:SilhouetteSettings}>) => {
  let mask:BinaryMask|undefined
  try {
    if (data.silhouette) {
      mask=binaryMask(data.source,data.silhouette)
      const {regions,...result}=generateSilhouette(data.source,data.silhouette,mask)
      self.postMessage({result,mask,regions})
    } else self.postMessage({result:generateRelief(data.source,data.settings)})
  } catch (error) {
    self.postMessage({mask,error:error instanceof Error ? error.message : 'Unable to generate model.'})
  }
}
