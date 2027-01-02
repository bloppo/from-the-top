import { heightMap } from './heightMap'
import { imageSettingsError } from './imageSettings'
import { reliefGeometry } from './reliefGeometry'
import { verifiedMesh } from './meshValidation'
import { bounds } from './geometry'
import type { ImageSource } from './imageLoader'
import type { ImageGenerationSettings, ImportedConfiguration, ImageMetadata } from './types'

export function generateRelief(source:ImageSource,settings:ImageGenerationSettings) {
  const {widthPixels,heightPixels,format,filename} = source
  const generation:ImageMetadata = {method:'Relief',widthPixels,heightPixels,settings}
  const error = imageSettingsError(generation)
  if (error) throw new Error(error)
  const grid = heightMap(source,settings)
  const {width,baseThickness} = settings
  const {mesh,report} = verifiedMesh(reliefGeometry(grid,width,width*heightPixels/widthPixels,baseThickness))
  if (!report.volumeAvailable || report.boundaryEdges) throw new Error('The relief must be a closed solid.')
  const design:ImportedConfiguration = {
    filename,format,generation,mesh,geometryVersion:2,modelType:'Imported',unit:'mm',
    options:{center:true,mergeVertices:true,scale:1,units:'mm'},
    display:{edges:true,surfaces:true,labels:false,separation:0}
  }
  return {design,size:bounds(mesh.positions).size,report,edges:mesh.triangles.length*3/2}
}
export type ReliefResult = ReturnType<typeof generateRelief>
