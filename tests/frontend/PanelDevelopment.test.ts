/** @jest-environment node */
import { developPanel } from '../../src/sculpture-designer/panelDevelopment'
import { validatePattern } from '../../src/sculpture-designer/patternValidation'
import { solid } from '../../src/sculpture-designer/solids'
import { area, interiorAngles, edgeLength, surfaceArea } from '../../src/sculpture-designer/geometry'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { simplifyMesh } from '../../src/sculpture-designer/meshSimplification'
import { solidNames, type Point } from '../../src/sculpture-designer/types'

it.each([...solidNames])('preserves %s geometry and identifiers',name => {
  for (const source of solid(name,100).panels) {
    const flat = developPanel(source)
    expect(flat.area).toBeCloseTo(area(source),7)
    expect(flat.perimeter).toBeCloseTo(100*source.vertices.length)
    flat.edges.forEach((e,i) => {
      expect(e.length).toBeCloseTo(edgeLength(source.boundary[i].edge),8)
      expect(e.start.angle).toBeCloseTo(interiorAngles(source)[i],8)
      expect(e.neighbor).toBe(source.boundary[i].edge.panels.find(p => p !== source)?.id)
    })
    flat.edges[0].length++
    expect(() => validatePattern(source,flat)).toThrow()
  }
})

it.each(['Flat','Spherical'] as const)('develops %s tessellation',projection => {
  const model = solid('Icosahedron',100,{frequency:3,projection,preserveDiameter:true})
  expect(model.panels.map(developPanel).reduce((n,p) => n+p.area,0)).toBeCloseTo(surfaceArea(model))
})

it('measures the accepted simplified mesh',async () => {
  const model = solid('Icosahedron',100,{frequency:4,projection:'Spherical',preserveDiameter:true})
  const mesh = {positions:model.vertices.map(v => v.position),
    triangles:model.panels.map(p => p.vertices.map(v => model.vertices.indexOf(v)) as Point)}
  const result = await simplifyMesh(mesh,{targetPanels:100,errorPercent:5,preserveBoundaries:true})
  const panels = importedSculpture(result.mesh).panels.map(developPanel)
  expect(panels.length).toBeLessThan(320)
  expect(panels.reduce((n,p) => n+p.area,0)).toBeCloseTo(result.after.area)
})
