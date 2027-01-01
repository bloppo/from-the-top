import { area, diameter, dihedral, interiorAngles, volume } from '../../src/sculpture-designer/geometry'
import { solid } from '../../src/sculpture-designer/solids'
import type { SolidName } from '../../src/sculpture-designer/types'
import { validateSolid } from '../../src/sculpture-designer/validation'

const cases: [SolidName, number, number, number, number, number, number][] = [
  ['Tetrahedron',4,6,4,3,70.52878,Math.sqrt(2)/12],
  ['Cube',8,12,6,4,90,1],
  ['Octahedron',6,12,8,3,109.47122,Math.sqrt(2)/3],
  ['Dodecahedron',20,30,12,5,116.56505,(15+7*Math.sqrt(5))/4],
  ['Icosahedron',12,30,20,3,138.18969,5*(3+Math.sqrt(5))/12],
]

it.each(cases)('builds a regular %s', (name,v,e,f,n,theta,capacity) => {
  const m = solid(name,1)
  expect([m.vertices.length,m.edges.length,m.panels.length]).toEqual([v,e,f])
  for (const edge of m.edges) expect(dihedral(edge)).toBeCloseTo(theta,4)
  for (const panel of m.panels) {
    expect(panel.vertices).toHaveLength(n)
    expect(area(panel)).toBeCloseTo(n / (4 * Math.tan(Math.PI/n)), 7)
    for (const a of interiorAngles(panel)) expect(a).toBeCloseTo(180 - 360/n)
  }
  expect(volume(m)).toBeCloseTo(capacity,7)
  for (const length of [0.01, 100, 1000000]) {
    const resized = solid(name,length)
    expect(diameter(resized)/length).toBeCloseTo(diameter(m),7)
    expect(volume(resized)/length**3).toBeCloseTo(capacity,7)
  }
})

it('rejects mismatched counts and nonplanar faces', () => {
  const model = solid('Cube', 1)
  expect(() => validateSolid(model,'Tetrahedron',1)).toThrow()
  model.vertices[0].position[2] += 0.1
  expect(() => validateSolid(model,'Cube',1)).toThrow()
})
