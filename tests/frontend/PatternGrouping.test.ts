import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { fabricate } from '../../src/sculpture-designer/fabricationPatterns'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { groupPatterns } from '../../src/sculpture-designer/patternGrouping'
import { developPanel } from '../../src/sculpture-designer/panelDevelopment'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { solid } from '../../src/sculpture-designer/solids'
import { solidNames, type Point } from '../../src/sculpture-designer/types'

it('matches rotated tab layouts while separating opposite and adjacent pairs',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const layout = (indices:number[]) => {
    const panel = developPanel(model.panels[0])
    const overrides = Object.fromEntries(panel.edges.map((e,i) => [e.id,{owner:indices.includes(i) ? panel.id : null}]))
    return fabricate(panel,graph,{settings:{...defaultTabs.settings,enabled:true},overrides})
  }
  expect(groupPatterns([layout([0,1]),layout([1,2]),layout([0,2])]).patterns.map(p => p.panels.length)).toEqual([2,1])
})

it('keeps repeated invalid drafts grouped while depth is empty',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const panel = fabricate(developPanel(model.panels[0]),graph,{
    settings:{...defaultTabs.settings,enabled:true,depth:NaN},overrides:{}
  })
  expect(panel.fabrication?.invalid).toBe(4)
  expect(groupPatterns([panel,{...panel,id:'Copy'}]).patterns).toHaveLength(1)
})

it.each([...solidNames])('uses one pattern for %s',name => {
  const panels = solid(name,40).panels.map(developPanel)
  const result = groupPatterns(panels)
  expect(result.patterns).toHaveLength(1)
  expect(result.patterns[0].panels).toHaveLength(panels.length)
  expect(result.totalPerimeter).toBeCloseTo(40*panels.length*panels[0].edges.length)
})

it('groups rotated copies separately from mirrored scalene triangles',() => {
  const triangle = (positions:Point[]) => developPanel(importedSculpture({positions,triangles:[[0,1,2]]}).panels[0])
  const a = triangle([[0,0,0],[3,0,0],[0,4,0]])
  const b = triangle([[0,3,0],[-4,0,0],[0,0,0]])
  const c = triangle([[0,0,0],[0,4,0],[3,0,0]])
  expect(groupPatterns([a,b,c]).patterns.map(p => p.panels.length)).toEqual([2,1])
  expect(a.edges.every(e => !e.neighbor)).toBe(true)
})

it('indexes ten thousand panels without duplicating patterns',() => {
  const triangle = developPanel(solid('Icosahedron',100).panels[0])
  const result = groupPatterns(Array.from({length:10000},(_,i) => ({...triangle,id:'P'+i})))
  expect(result.byPanel.size).toBe(10000)
  expect(result.patterns).toHaveLength(1)
  expect(result.totalArea).toBeCloseTo(triangle.area*10000)
})

it('distinguishes matching panels with different bend allowances',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const panels = [0,0.25].map(correction => fabricate(developPanel(model.panels[0]),graph,{
    settings:{...defaultTabs.settings,enabled:true},overrides:{},material:{...defaultMaterial,enabled:true,correction}
  }))
  expect(groupPatterns(panels).patterns).toHaveLength(2)
})
