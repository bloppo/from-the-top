import { generateRelief } from './imageGeneration'
import type { ImageSource } from './imageLoader'
import type { ImageGenerationSettings } from './types'

self.onmessage = ({data}:MessageEvent<{source:ImageSource,settings:ImageGenerationSettings}>) => {
  try {
    self.postMessage({result:generateRelief(data.source,data.settings)})
  } catch (error) {
    self.postMessage({error:error instanceof Error ? error.message : 'Unable to generate relief.'})
  }
}
