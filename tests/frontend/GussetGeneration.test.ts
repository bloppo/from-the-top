import { solidNames } from '../../src/sculpture-designer/types'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const gussets = {...defaultGussets,enabled:true}
const tabs = {...defaultTabs,gussets}

it.each([...solidNames])('supports every joint of the %s',name => {
  const model = solid(name,100)
  expect(generateGussets(model,defaultTabs).items).toHaveLength(0)
  const data = generateGussets(model,tabs)
  expect(data.items).toHaveLength(model.edges.length)
  expect(data.patterns).toHaveLength(1)
  expect(data.patterns[0].items).toHaveLength(model.edges.length)
})
it('skips flat subdivision seams, open boundaries and concave joints',() => {
  const base = solid('Icosahedron',100,{frequency:2,projection:'Flat',preserveDiameter:true})
  const result = generateGussets(base,tabs)
  expect(result.items).toHaveLength(60)
  const mesh = importedSculpture({positions:[[0,0,0],[100,0,0],[0,100,0],[0,0,100]],triangles:[[0,1,2],[1,0,3]]})
  expect(generateGussets(mesh,tabs)).toMatchObject({items:[],concave:['E01']})
})
it('supports convex imported joints and spherical tessellation',() => {
  const imported = importedSculpture({positions:[[0,0,0],[100,0,0],[0,100,0],[0,0,100]],triangles:[[0,2,1],[1,3,0]]})
  const data = generateGussets(imported,tabs)
  expect(data.items).toHaveLength(1)
  expect(data.items[0].geometry.angle).toBeCloseTo(90)
  expect(data.patterns).toHaveLength(1)
  const sphere = solid('Icosahedron',200,{frequency:2,projection:'Spherical',preserveDiameter:true})
  expect(generateGussets(sphere,tabs).items).toHaveLength(120)
})

it('keeps slot identity under moves and removals',() => {
  const data = generateGussets(solid('Cube',100),{...tabs,gussets:{...gussets,count:2,overrides:{'G01-1':25,'G01-2':null}}})
  expect(data.items).toHaveLength(23)
  expect(data.items[0].station).toBe(25)
  expect(data.removed).toEqual(['G01-2'])
})
