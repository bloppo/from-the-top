export type Point = [number, number, number]
export type Vertex = { id: string, position: Point }
export type Edge = { id: string, start: Vertex, end: Vertex, panels: Panel[] }
export type PanelEdge = { edge: Edge, reversed: boolean }
export type Panel = { id: string, vertices: Vertex[], boundary: PanelEdge[], normal: Point }
export type Joint = { edge: Edge, intendedAngle: number, fold: 'Mountain' | 'Valley' | 'Flat' }
export type Sculpture = { vertices: Vertex[], edges: Edge[], panels: Panel[], joints: Joint[] }
export type Display = { surfaces: boolean, edges: boolean, labels: boolean }
