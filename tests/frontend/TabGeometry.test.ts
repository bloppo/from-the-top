import { makeTab } from '../../src/sculpture-designer/tabGeometry'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { developPanel } from '../../src/sculpture-designer/panelDevelopment'
import { solid } from '../../src/sculpture-designer/solids'

const edge = developPanel(solid('Cube',100).panels[0]).edges[0]

it('extends a rectangular tab outwards and replaces its hinge in the cut',() => {
  const g = makeTab(edge,{...defaultTabs.settings,shape:'Rectangular'}).geometry!
  expect(g.hinge).toBeCloseTo(96)
  expect(g.area).toBeCloseTo(960)
  expect(g.cutDelta).toBeCloseTo(20)
  expect(g.points[1].y).toBeCloseTo(-10)
})

it('uses taper measured from the outward normal',() => {
  const g = makeTab(edge,{...defaultTabs.settings,taper:45}).geometry!
  expect(g.area).toBeCloseTo(860)
  expect(g.cutDelta).toBeCloseTo(20*Math.SQRT2-20)
})

it.each([{depth:0},{depth:NaN},{clearance:-1},{clearance:50},{taper:90},{taper:85}])('rejects invalid geometry %o',values => {
  expect(makeTab(edge,{...defaultTabs.settings,...values}).error).toBeTruthy()
})
