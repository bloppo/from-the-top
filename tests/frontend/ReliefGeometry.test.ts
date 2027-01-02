import { reliefGeometry } from '../../src/sculpture-designer/reliefGeometry'
import { verifiedMesh, workingLimit } from '../../src/sculpture-designer/meshValidation'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { volume } from '../../src/sculpture-designer/geometry'

it.each([[2,2],[2,68],[68,2],[32,32],[68,68]])('closes a %i × %i grid with outward winding', (columns,rows) => {
  const values = new Float64Array(columns*rows).fill(2)
  const mesh = reliefGeometry({columns,rows,values},100,50,3)
  const checked = verifiedMesh(mesh)
  expect(checked.report.volumeAvailable).toBe(true)
  expect(checked.report.boundaryEdges).toBe(0)
  expect(checked.mesh.triangles[0]).toEqual(mesh.triangles[0])
  expect(mesh.triangles.length).toBeLessThanOrEqual(workingLimit)
  expect(volume(importedSculpture(mesh))).toBeCloseTo(25000)
})
