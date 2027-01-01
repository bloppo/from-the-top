import { gussetGeometry } from '../../src/sculpture-designer/gussetGeometry'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'

it('uses the interior angle and retains both contact lengths after truncation',() => {
  const triangle = gussetGeometry(90,defaultGussets)
  expect(triangle.area).toBeCloseTo(200)
  expect(triangle.width).toBeCloseTo(20*Math.SQRT2)
  const cut = gussetGeometry(90,{...defaultGussets,shape:'Truncated',relief:2})
  expect(cut.outline).toHaveLength(4)
  expect(cut.area).toBeCloseTo(240)
  const [a,b,c,d] = cut.outline
  expect(Math.hypot(a.x-d.x,a.y-d.y)).toBeCloseTo(20)
  expect(Math.hypot(b.x-c.x,b.y-c.y)).toBeCloseTo(20)
  expect(() => gussetGeometry(180,defaultGussets)).toThrow()
})
