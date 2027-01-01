import { icosahedron } from '../../src/sculpture-designer/icosahedron'
import { area, dihedral, edgeLength, interiorAngles } from '../../src/sculpture-designer/geometry'

import { volume } from '../../src/sculpture-designer/geometry'

it('distinguishes coplanar seams from mountain folds', () => {
  const mesh = icosahedron(10)
  const edge = mesh.edges[0]
  expect(dihedral({...edge, panels:[edge.panels[0],edge.panels[0]]})).toBe(180)
  expect(dihedral(edge)).toBeLessThan(180)
})

it('scales enclosed volume with the cube of edge length', () => {
  expect(volume(icosahedron(2))).toBeCloseTo(8 * volume(icosahedron(1)))
})

it('measures every equilateral panel and interior dihedral angle', () => {
  const model = icosahedron(100)
  for (const edge of model.edges) {
    expect(edgeLength(edge)).toBeCloseTo(100)
    expect(dihedral(edge)).toBeCloseTo(138.189685, 5)
  }
  for (const panel of model.panels) {
    expect(area(panel)).toBeCloseTo(2500 * Math.sqrt(3))
    for (const angle of interiorAngles(panel)) expect(angle).toBeCloseTo(60)
  }
})

it('preserves identities and scales lengths and areas independently', () => {
  const a = icosahedron(1)
  const b = icosahedron(2)
  for (const [i, edge] of a.edges.entries()) {
    expect(b.edges[i].id).toBe(edge.id)
    expect(edgeLength(b.edges[i])).toBeCloseTo(2 * edgeLength(edge))
    expect(dihedral(b.edges[i])).toBeCloseTo(dihedral(edge))
  }
  expect(area(b.panels[0])).toBeCloseTo(4 * area(a.panels[0]))
  for (const size of [0, -1, Infinity, NaN]) expect(() => icosahedron(size)).toThrow(RangeError)
})
