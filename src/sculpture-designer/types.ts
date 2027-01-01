export type Point = [number, number, number]
export type Vertex = { id: string, position: Point }
export type Edge = { id: string, start: Vertex, end: Vertex, panels: Panel[] }
export type PanelEdge = { edge: Edge, reversed: boolean }
export type Panel = { id: string, basePanelId?: string, vertices: Vertex[], boundary: PanelEdge[], normal: Point }
export type TessellationSettings = { frequency: number, projection: 'Flat' | 'Spherical', preserveDiameter: true }
export type Joint = { edge: Edge, intendedAngle: number, fold: 'Mountain' | 'Valley' | 'Flat' }
export type Sculpture = { vertices: Vertex[], edges: Edge[], panels: Panel[], joints: Joint[] }
export type Display = { surfaces: boolean, edges: boolean, labels: boolean, separation: number, isolated: boolean }
export const solidNames = ['Tetrahedron', 'Cube', 'Octahedron', 'Dodecahedron', 'Icosahedron'] as const
export type SolidName = typeof solidNames[number]

export type Configuration = {
  geometryVersion: 1
  modelType: SolidName
  edgeLength: number
  unit: 'mm'
  frequency: number
  projection: TessellationSettings['projection']
  display: Omit<Display, 'isolated'>
}

export type SavedDesign = {
  id: string, name: string, description: string, revision: number
  createdAt: string, updatedAt: string, createdBy: string, updatedBy: string
  configuration: Configuration
}
