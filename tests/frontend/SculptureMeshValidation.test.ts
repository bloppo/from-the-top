import { importedSculpture, normalizeMesh } from '../../src/sculpture-designer/meshNormalization'
import { inspectMesh } from '../../src/sculpture-designer/meshValidation'
import { volume } from '../../src/sculpture-designer/geometry'
import type { MeshGeometry, Point } from '../../src/sculpture-designer/types'

const positions: Point[] = [[0,0,0],[1,0,0],[0,1,0],[0,0,1],[0,0,-1]]
const check = (triangles:Point[]) => inspectMesh({positions,triangles}).report

it('identifies invalid triangles and winding', () => {
  expect(check([[0,1,2],[0,1,3]]).inconsistentEdges).toBe(1)
  expect(check([[0,1,2],[1,0,3],[0,1,4]]).nonManifoldEdges).toBe(1)
  expect(check([[0,3,4]]).degenerateFaces).toBe(1)
  expect(() => check([[1,0,2],[0,2,1]])).toThrow(/Duplicate/)
  expect(() => check([[1,0,5]])).toThrow(/index/)
  expect(() => inspectMesh({positions:[[NaN,0,0]],triangles:[[0,0,0]]})).toThrow(/coordinates/)
})

it('welds coincident vertices and excludes boundary edges from joints', () => {
  const raw: MeshGeometry = {positions:[...positions.slice(0,4),positions[0]],triangles:[[0,1,2],[1,4,3]]}
  const options = {units:'mm' as const,center:false,mergeVertices:true,scale:1}
  const {mesh,report} = normalizeMesh(raw,options)
  expect(report.boundaryEdges).toBe(4)
  expect(importedSculpture(mesh).joints).toHaveLength(1)
  expect(normalizeMesh(raw,{...options,mergeVertices:false}).report.boundaryEdges).toBe(6)
})

it('measures an inset roof and recognizes its concave folds', () => {
  const model = importedSculpture({
    positions:[[0,0,0],[2,0,0],[2,2,0],[0,2,0],[0,0,2],[2,0,2],[2,2,2],[0,2,2],[1,1,1]],
    triangles:[[0,2,1],[0,3,2],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],
      [3,0,4],[3,4,7],[4,5,8],[5,6,8],[6,7,8],[7,4,8]],
  })
  expect(model.report?.volumeAvailable).toBe(true)
  expect(volume(model)).toBeCloseTo(8 - 4/3)
  expect(model.joints.filter(j => j.fold === 'Valley')).toHaveLength(4)
})

it('corrects closed inward winding without requiring a centered origin', () => {
  const model = importedSculpture({positions:positions.slice(0,4).map(([x,y,z])=>[x+7,y+9,z+2]),
    triangles:[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]})
  expect(model.report?.volumeAvailable).toBe(true)
  expect(volume(model)).toBeCloseTo(1/6)
  expect(model.joints.every(j=>j.fold==='Mountain')).toBe(true)
})
