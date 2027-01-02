export type Point = [number, number, number]
export type Point2D = { x: number, y: number }
export type FlatVertex = Point2D & { id: string, angle: number }
export type FlatEdge = { id: string, start: FlatVertex, end: FlatVertex, length: number, neighbor?: string }
export type PatternDimensions = { width: number, height: number, area: number, perimeter: number }
export type TabDimensions = { depth:number, clearance:number, taper:number, shape:'Rectangular'|'Trapezoidal' }
export type TabSettings = TabDimensions & { enabled:boolean, foldLines:boolean, dimensions:boolean }
export type TabAssignment = { owner?:string | null, dimensions?:TabDimensions }
export type MaterialProfile = {
  name:string, thickness:number, radius:number, kFactor:number, correction:number, reference:'Outside'|'Inside',
  enabled:boolean, showOriginal:boolean, showCompensated:boolean
}
export type BendResult = {
  allowance:number, deduction:number, inside:number, outside:number, shift:number, depth:number
}
export type GussetSettings = {
  enabled:boolean, shape:'Triangular'|'Truncated', contact:number, count:number, clearance:number,
  relief:number, inherit:boolean, thickness:number, labels:boolean, overrides:Record<string,number|null>
}
export type GussetGeometry = { outline:Point2D[], angle:number, contact:number, relief:number } & PatternDimensions
export type Gusset = {
  id:string, edge:Edge, station:number, thickness:number, geometry:GussetGeometry,
  points:Point[], error?:string, warning?:string
}
export type GussetPattern = {code:string, items:Gusset[]}
export type GussetSet = {items:Gusset[], removed:string[], concave:string[], patterns:GussetPattern[], error?:string}
export type RibAxis = 0|1|2
export type RibSettings = {
  enabled:boolean, style:'Solid'|'Ring'|'Interlocking', horizontal:number, vertical:number, transverse:number,
  ringWidth:number, inherit:boolean, thickness:number, clearance:number, slotClearance:number,
  automaticSlots:boolean, labels:boolean, overrides:Record<string,number|null>
}
export type RibPlane = { id:string, axis:RibAxis, u:RibAxis, v:RibAxis, station:number, thickness:number }
export type RibSlot = { mate:string, width:number, depth:number, path:Point2D[] }
export type Rib = RibPlane & PatternDimensions & {
  paths:Point2D[][], slots:RibSlot[], panels:string[], issues:string[], warnings:string[]
}
export type RibPattern = {code:string,items:Rib[]}
export type RibSet = {items:Rib[],patterns:RibPattern[],removed:string[],error?:string}
export type TabSession = { ribs?:RibSettings, gussets?:GussetSettings, settings:TabSettings, overrides:Record<string,TabAssignment>, material?:MaterialProfile }
export type TabGeometry = { points:Point2D[], area:number, hinge:number, cutDelta:number, fold?:[Point2D,Point2D] }
export type JoiningTab = { edgeId:string, dimensions:TabDimensions, geometry?:TabGeometry, error?:string, bend?:BendResult, direction?:Joint['fold'] }
export type TabValidationReport = { invalid:number, count:number, tabArea:number, cutLength:number, foldLength:number }
export type FabricationPattern = TabValidationReport & {
  tabs:(JoiningTab | undefined)[], outline:Point2D[], minX:number, minY:number, width:number, height:number
}
export type FlatPanel = PatternDimensions & { id: string, vertices: FlatVertex[], edges: FlatEdge[], fabrication?:FabricationPattern }
export type PanelPattern = { code: string, representative: FlatPanel, panels: FlatPanel[] }
export type DevelopmentSettings = { grid: boolean, labels: boolean, dimensions: boolean, angles: boolean, neighbors: boolean, folds: boolean }
export type Workspace = '3D Model' | 'Flat Panels' | 'Pattern Library' | 'Assembly' | 'Gussets' | 'Ribs' | 'Sheet Layout' | 'Export & Print'
export type PrintSettings = {
  paper:'US Letter'|'US Legal'|'A4'|'A3', orientation:'Automatic'|'Portrait'|'Landscape',
  margin:number, calibration:boolean
}
export type ExportSettings = PrintSettings & {
  scope:'Selected panel'|'Selected pattern'|'All unique patterns'|'All panels'|'Selected gusset'|'All gussets'|'Unique gusset patterns'|'Selected rib'|'All ribs'|'Unique rib patterns'|'Complete fabrication set',
  panelIds:boolean, edgeIds:boolean, dimensions:boolean, foldLines:boolean
}
export type NestingSettings = {width:number,height:number,margin:number,gap:number,grainLocked:boolean,stock:string}
export type LaserCutSettings = {
  compensate:boolean,kerf:number,exterior:boolean,interior:boolean,folds:boolean,panelIds:boolean,edgeIds:boolean,reference:boolean
}
export type FabricationSettings = { laser?:LaserCutSettings, sheet?:NestingSettings, tabs:TabSession, output:ExportSettings }
export type CuttingPattern = {
  identifiers?:{point:Point2D,text:string,angle:number,edge:boolean}[],
  placements?:{cut:CuttingPattern,transform:string}[],
  rib?:Rib, holes?:Point2D[][],
  panel:Pick<FlatPanel,'id'|'area'|'fabrication'>, gusset?:Gusset, code:string, quantity:number, width:number, height:number,
  outline:Point2D[], folds:{start:Point2D,end:Point2D,direction:Joint['fold']}[],
  annotations:{point:Point2D,text:string,angle:number}[]
}
export type FoldInstruction = { direction: Joint['fold'], interiorDegrees: number, foldDegrees: number }
export type AssemblyGroup = { id: string, panels: Panel[] }
export type AssemblyConnection = {
  edge: Edge, group: AssemblyGroup, instruction?: FoldInstruction,
  kind: Joint['fold'] | 'Boundary' | 'Missing'
}
export type AssemblyGraph = {
  groups: AssemblyGroup[], connections: AssemblyConnection[], byEdge: Map<string,AssemblyConnection>
}
export type AssemblyReport = { connectionCount:number, boundaryCount:number, missingCount:number, groupCount:number }
export type AssemblyOperation = {
  id:string, stage:string, panel?:Panel, rib?:Rib, gusset?:Gusset,
  connection?:AssemblyConnection, owner?:string, warning?:string
}
export type AssemblyStep = AssemblyOperation & {
  requires:string[], title:string, instructions:string[]
}
export type AssemblyPlan = {steps:AssemblyStep[],warnings:string[]}
export type Vertex = { id: string, position: Point }
export type Edge = { id: string, start: Vertex, end: Vertex, panels: Panel[] }
export type PanelEdge = { edge: Edge, reversed: boolean }
export type Panel = { id: string, basePanelId?: string, vertices: Vertex[], boundary: PanelEdge[], normal: Point }
export type TessellationSettings = { frequency: number, projection: 'Flat' | 'Spherical', preserveDiameter: true }
export type Joint = { edge: Edge, intendedAngle: number, fold: 'Mountain' | 'Valley' | 'Flat' }
export type Sculpture = { vertices: Vertex[], edges: Edge[], panels: Panel[], joints: Joint[], report?: MeshReport }
export type Display = { surfaces: boolean, edges: boolean, labels: boolean, separation: number, isolated: boolean }
export const solidNames = ['Tetrahedron', 'Cube', 'Octahedron', 'Dodecahedron', 'Icosahedron'] as const
export type SolidName = typeof solidNames[number]

export type MeshGeometry = { positions: Point[], triangles: Point[] }
export type MeshReport = {
  boundaryEdges: number, nonManifoldEdges: number, degenerateFaces: number, inconsistentEdges: number
  volumeAvailable: boolean
}
export type ImportSettings = { units: 'mm' | 'cm' | 'm' | 'in', mergeVertices: boolean, center: boolean, scale: number }
export type SimplificationSettings = { targetPanels: number, errorPercent: number, preserveBoundaries: boolean }
export type SimplificationResult = {
  originalPanels: number, resultPanels: number, settings: SimplificationSettings, estimatedPercent: number
}
export type MeshMeasurements = {
  panels: number, vertices: number, area: number, volume: number | null, shortest: number, longest: number, boundaries: number
}
export type Reduction = {
  mesh: MeshGeometry, metadata: SimplificationResult, before: MeshMeasurements, after: MeshMeasurements
}
export type ImageGenerationSettings = {
  width:number, depth:number, baseThickness:number, resolution:number, smoothing:number, invert:boolean
}
export type SilhouetteSettings = {
  width:number,depth:number,threshold:number,invert:boolean,channel:'Auto'|'Brightness'|'Alpha',
  smoothing:number,tolerance:number,preserveOpenings:boolean,removeSpecks:boolean,allRegions:boolean
}
export type ContourRegion = {outer:Point2D[],holes:Point2D[][]}
export type ImageMetadata = {widthPixels:number,heightPixels:number} & (
  {method:'Relief',settings:ImageGenerationSettings} | {method:'Silhouette',settings:SilhouetteSettings})
export type ImportedConfiguration = {
  generation?:ImageMetadata
  fabrication?: FabricationSettings
  simplification?: SimplificationResult
  geometryVersion: 2, modelType: 'Imported', unit: 'mm', filename: string, format: 'OBJ' | 'GLB' | 'PNG' | 'JPEG' | 'WEBP'
  mesh: MeshGeometry, options: ImportSettings, display: Omit<Display, 'isolated'>
}
export type Configuration = SolidConfiguration | ImportedConfiguration
export type SolidConfiguration = {
  fabrication?: FabricationSettings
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
