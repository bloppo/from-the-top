import { solid } from '../../src/sculpture-designer/solids'
import { solidNames } from '../../src/sculpture-designer/types'
import { diameter, surfaceArea, volume } from '../../src/sculpture-designer/geometry'
import { initialSettings, tessellate } from '../../src/sculpture-designer/tessellation'

describe.each(solidNames)('%s subdivision', name => {
  const base = solid(name,100)
  for (const projection of ['Flat','Spherical'] as const) {
    it.each([1,2,3,4])(projection + ' at frequency %i', frequency => {
      const mesh = tessellate(base,{...initialSettings, frequency, projection})
      if (frequency === 1) {
        expect(mesh).toBe(base)
        return
      }
      const perFace = (base.panels[0].vertices.length === 3 ? 1 : base.panels[0].vertices.length) * frequency**2
      const count = base.panels.length * perFace
      expect(mesh.panels).toHaveLength(count)
      expect(mesh.edges).toHaveLength(count*3/2)
      expect(mesh.vertices).toHaveLength(2+count/2)
      expect(diameter(mesh)).toBeCloseTo(diameter(base),8)
      for (const p of base.panels) expect(mesh.panels.filter(f => f.basePanelId === p.id)).toHaveLength(perFace)
      expect(mesh.edges.every(e => e.panels.length === 2 && e.panels.every(p =>
        p.vertices.includes(e.start) && p.vertices.includes(e.end)))).toBe(true)
      if (projection === 'Flat') {
        expect(volume(mesh)).toBeCloseTo(volume(base),6)
        expect(surfaceArea(mesh)).toBeCloseTo(surfaceArea(base),6)
        expect(mesh.joints.filter(j => j.fold !== 'Flat')).toHaveLength(base.edges.length * frequency)
      } else {
        expect(mesh.vertices.every(v => Math.abs(Math.hypot(...v.position)-diameter(base)/2)<1e-8)).toBe(true)
        expect(volume(mesh)).toBeGreaterThan(volume(base))
      }
    })
  }
})

it.each([0,5,2.5,NaN])('rejects invalid frequency %s',frequency => {
  expect(() => solid('Cube',1,{...initialSettings,frequency})).toThrow(RangeError)
})
