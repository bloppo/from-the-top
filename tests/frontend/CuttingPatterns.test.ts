import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { cuttingPattern } from '../../src/sculpture-designer/cuttingPatterns'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { preparePanels } from '../../src/sculpture-designer/fabricationPatterns'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { solid } from '../../src/sculpture-designer/solids'

it('replaces each tab hinge with its three exterior cuts at full scale',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const [face] = preparePanels(model,graph,{settings:{...defaults.tabs.settings,enabled:true,shape:'Rectangular'},overrides:{}})
  const cut = cuttingPattern(face,'A01',1,graph,defaults.output)
  expect(cut.width).toBeCloseTo(120)
  expect(cut.height).toBeCloseTo(120)
  expect(cut.folds).toHaveLength(4)
  for (const {start:a,end:b,direction} of cut.folds) {
    expect(direction).toBe('Mountain')
    expect(Math.hypot(a.x-b.x,a.y-b.y)).toBeCloseTo(96)
  }
  const length = cut.outline.reduce((sum,v,i,points) => {
    const next = points[(i+1)%points.length]
    return sum+Math.hypot(next.x-v.x,next.y-v.y)
  },0)
  expect(length).toBeCloseTo(480)
})

it('uses the compensated hinge in cutting coordinates',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const [p] = preparePanels(model,graph,{...defaults.tabs,settings:{...defaults.tabs.settings,enabled:true},
    material:{...defaultMaterial,enabled:true}})
  const cut = cuttingPattern(p,'A01',1,graph,defaults.output)
  const tab = p.fabrication!.tabs[0]!
  const root = tab.geometry!.points[0]
  const offset = tab.bend!.shift
  expect(cut.folds[0].start.y).toBeCloseTo(cut.height+p.fabrication!.minY-root.y+offset)
})
