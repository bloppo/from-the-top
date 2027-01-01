import { fabricate, tabTotals } from '../../src/sculpture-designer/fabricationPatterns'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { solid } from '../../src/sculpture-designer/solids'
import { developPanel } from '../../src/sculpture-designer/panelDevelopment'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it.each([100,3])('counts valid material once and skips impossible tabs at %i mm',length => {
  const model = solid('Cube',length)
  const graph = buildAssemblyGraph(model)
  const panels = model.panels.map(developPanel)
  const result = panels.map(p => fabricate(p,graph,{
    settings:{...defaultTabs.settings,enabled:true,shape:'Rectangular'},overrides:{}
  }))
  const count = length === 100 ? 12 : 0
  expect(tabTotals(result)).toEqual({count,invalid:12-count,tabArea:count*960,
    foldLength:count*96,cutLength:24*length+count*20})
  expect(panels[0].fabrication).toBeUndefined()
  for (const panel of result) {
    const f = panel.fabrication!
    const perimeter = f.outline.reduce((sum,p,i,a) => {
      const q = a[(i+1)%a.length]
      return sum+Math.hypot(q.x-p.x,q.y-p.y)
    },0)
    expect(perimeter).toBeCloseTo(f.cutLength)
  }
})
