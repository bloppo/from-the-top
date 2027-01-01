import { simplifyMesh } from './meshSimplification'
import type { MeshGeometry, SimplificationSettings } from './types'

self.onmessage = async ({data}: MessageEvent<{mesh: MeshGeometry, settings: SimplificationSettings}>) => {
  try {
    self.postMessage({result:await simplifyMesh(data.mesh,data.settings)})
  } catch (error) {
    self.postMessage({error:error instanceof Error ? error.message : 'Could not simplify this mesh.'})
  }
}
