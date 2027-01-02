import { imageKey, imageSettingsError } from './imageSettings'
import type { Configuration, Display, SolidConfiguration, SolidName, TessellationSettings } from './types'
import { defaultRibs } from './ribSettings'
import { defaultGussets } from './gussetSettings'
import { defaultMaterial } from './materialProfiles'
import { preferences, settingsKey } from './exportSettings'
import { checkAssignments } from './tabAssignment'
import { solid } from './solids'
import { importedSculpture } from './meshNormalization'
import { verifiedMesh } from './meshValidation'
import { validateDisplay } from './validation'
import { bounds } from './geometry'
import { solidNames } from './types'

export function serialize(modelType: SolidName, edgeLength: number, settings: TessellationSettings, display: Display): SolidConfiguration {
  const { surfaces, edges, labels, separation } = display
  return { geometryVersion: 1, modelType, edgeLength, unit: 'mm', frequency: settings.frequency,
    projection: settings.projection, display: { surfaces, edges, labels, separation } }
}

export const blank = serialize('Icosahedron', 100,
  { frequency: 1, projection: 'Flat', preserveDiameter: true },
  { surfaces: true, edges: true, labels: true, separation: 0, isolated: false })

export function restore(config: Configuration) {
  const saved = preferences(config.fabrication)
  const fabrication = {...saved,tabs:{...saved.tabs,ribs:saved.tabs.ribs ?? defaultRibs,
    gussets:saved.tabs.gussets ?? defaultGussets,material:saved.tabs.material ?? defaultMaterial}}
  if (!validateDisplay(config.display) || config.unit !== 'mm') throw new Error('Unsupported sculpture configuration.')
  if (config.geometryVersion === 2) {
    const image = ['JPEG','PNG','WEBP'].includes(config.format)
    if (config.modelType !== 'Imported' || (!image && !['OBJ','GLB'].includes(config.format)) ||
        !Number.isFinite(config.options?.scale) || config.options.scale <= 0) throw new Error('Invalid imported design.')
    const { mesh,report } = verifiedMesh(config.mesh)
    if (image) {
      const extension = config.filename?.split('.').pop()?.toUpperCase()
      if (!config.generation || imageSettingsError(config.generation) || !report.volumeAvailable ||
          (extension==='JPG' ? 'JPEG' : extension)!==config.format) throw new Error('Invalid image relief or silhouette.')
    } else if (config.generation!==undefined) throw new Error('Unexpected image metadata.')
    if (config.simplification) {
      const {originalPanels,resultPanels,estimatedPercent,settings} = config.simplification
      if (!Number.isInteger(originalPanels) || originalPanels > 100000 || originalPanels <= resultPanels ||
          resultPanels !== mesh.triangles.length || !Number.isFinite(estimatedPercent) || estimatedPercent < 0 ||
          !Number.isInteger(settings?.targetPanels) || settings.targetPanels < 1 ||
          settings.targetPanels >= originalPanels || settings.targetPanels > 10000 ||
          typeof settings.preserveBoundaries !== 'boolean' || !Number.isFinite(settings.errorPercent) ||
          settings.errorPercent < 0 || settings.errorPercent > 100 || estimatedPercent > settings.errorPercent + 1e-5) {
        throw new Error('Invalid simplification metadata.')
      }
    }
    if (Object.keys(fabrication.tabs.overrides).length) checkAssignments(importedSculpture(mesh),fabrication.tabs)
    return { fabrication, name: blank.modelType, length: bounds(mesh.positions).longest,
      settings: {frequency:1, projection:'Flat' as const, preserveDiameter:true as const},
      display:{...config.display, isolated:false}, imported:{...config,mesh} }
  }
  const { modelType, edgeLength, frequency, projection, display } = config
  if (config.geometryVersion !== 1 || config.unit !== 'mm' || !solidNames.includes(modelType) ||
    !Number.isFinite(edgeLength) || edgeLength < 0.01 || edgeLength > 1e6 ||
    !Number.isInteger(frequency) || frequency < 1 || frequency > 4 ||
    !['Flat','Spherical'].includes(projection)) {
    throw new Error('Unsupported sculpture configuration.')
  }
  if (Object.keys(fabrication.tabs.overrides).length) {
    checkAssignments(solid(modelType,edgeLength,{frequency,projection,preserveDiameter:true}),fabrication.tabs)
  }
  return { fabrication, name: modelType, length: edgeLength, settings: {frequency, projection, preserveDiameter: true as const},
    display: {...display, isolated: false}, imported: undefined }
}

export function matches(a: Configuration, b: Configuration) {
  if (settingsKey(a.fabrication) !== settingsKey(b.fabrication)) return false
  if (a.geometryVersion === 2 || b.geometryVersion === 2) {
    return a.geometryVersion === 2 && b.geometryVersion === 2 && a.filename === b.filename &&
      a.format===b.format && imageKey(a.generation)===imageKey(b.generation) &&
      a.simplification?.originalPanels === b.simplification?.originalPanels &&
      a.simplification?.estimatedPercent === b.simplification?.estimatedPercent &&
      a.simplification?.settings.targetPanels === b.simplification?.settings.targetPanels &&
      a.simplification?.settings.errorPercent === b.simplification?.settings.errorPercent &&
      a.simplification?.settings.preserveBoundaries === b.simplification?.settings.preserveBoundaries &&
      a.options.scale === b.options.scale && a.options.units === b.options.units &&
      a.options.center === b.options.center && a.options.mergeVertices === b.options.mergeVertices &&
      (a.mesh.positions === b.mesh.positions || JSON.stringify(a.mesh.positions) === JSON.stringify(b.mesh.positions)) &&
      (a.mesh.triangles === b.mesh.triangles || JSON.stringify(a.mesh.triangles) === JSON.stringify(b.mesh.triangles)) &&
      a.display.edges === b.display.edges && a.display.surfaces === b.display.surfaces &&
      a.display.labels === b.display.labels && a.display.separation === b.display.separation
  }
  return a.modelType === b.modelType && a.edgeLength === b.edgeLength &&
    a.frequency === b.frequency && a.projection === b.projection &&
    a.display.surfaces === b.display.surfaces && a.display.edges === b.display.edges &&
    a.display.labels === b.display.labels && a.display.separation === b.display.separation
}

export function panelCount(config: Configuration) {
  if (config.geometryVersion === 2) return config.mesh.triangles.length
  const { modelType, frequency } = config
  const [faces, factor] = { Tetrahedron:[4,1], Cube:[6,4], Octahedron:[8,1],
    Dodecahedron:[12,5], Icosahedron:[20,1] }[modelType]
  return frequency === 1 ? faces : faces * factor * frequency ** 2
}
