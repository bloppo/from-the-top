import type { Configuration, Display, SolidName, TessellationSettings } from './types'
import { solidNames } from './types'

export function serialize(modelType: SolidName, edgeLength: number, settings: TessellationSettings, display: Display): Configuration {
  const { surfaces, edges, labels, separation } = display
  return { geometryVersion: 1, modelType, edgeLength, unit: 'mm', frequency: settings.frequency,
    projection: settings.projection, display: { surfaces, edges, labels, separation } }
}

export const blank = serialize('Icosahedron', 100,
  { frequency: 1, projection: 'Flat', preserveDiameter: true },
  { surfaces: true, edges: true, labels: true, separation: 0, isolated: false })

export function restore(config: Configuration) {
  const { modelType, edgeLength, frequency, projection, display } = config
  if (config.geometryVersion !== 1 || config.unit !== 'mm' || !solidNames.includes(modelType) ||
    !Number.isFinite(edgeLength) || edgeLength < 0.01 || edgeLength > 1e6 ||
    !Number.isInteger(frequency) || frequency < 1 || frequency > 4 ||
    !['Flat','Spherical'].includes(projection) || !display ||
    !Number.isInteger(display.separation) || display.separation < 0 || display.separation > 100 ||
    ![display.edges,display.labels,display.surfaces].every(flag => typeof flag === 'boolean')) {
    throw new Error('Unsupported sculpture configuration.')
  }
  return { name: modelType, length: edgeLength, settings: {frequency, projection, preserveDiameter: true as const},
    display: {...display, isolated: false} }
}

export function matches(a: Configuration, b: Configuration) {
  return a.modelType === b.modelType && a.edgeLength === b.edgeLength &&
    a.frequency === b.frequency && a.projection === b.projection &&
    a.display.surfaces === b.display.surfaces && a.display.edges === b.display.edges &&
    a.display.labels === b.display.labels && a.display.separation === b.display.separation
}

export function panelCount({ modelType, frequency }: Configuration) {
  const [faces, factor] = { Tetrahedron:[4,1], Cube:[6,4], Octahedron:[8,1],
    Dodecahedron:[12,5], Icosahedron:[20,1] }[modelType]
  return frequency === 1 ? faces : faces * factor * frequency ** 2
}
