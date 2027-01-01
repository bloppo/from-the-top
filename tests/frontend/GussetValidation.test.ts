import { gussetError } from '../../src/sculpture-designer/gussetSettings'
import { validateGussets } from '../../src/sculpture-designer/exportValidation'
import { checkInterference } from '../../src/sculpture-designer/gussetValidation'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const gussets = {...defaultGussets,enabled:true}
const tabs = {...defaultTabs,gussets}

it('blocks overlapping stations, inadequate support and end clearance',() => {
  const model = solid('Cube',100)
  for (const extra of [{count:2,overrides:{'G01-1':50,'G01-2':50}},{contact:110},{clearance:50},{inherit:false,thickness:100}]) {
    const data = generateGussets(model,{...tabs,gussets:{...gussets,...extra}})
    expect(data.items[0].error).toBeTruthy()
    expect(() => validateGussets(data.items)).toThrow()
  }
})
it('flags a neighboring panel that cuts through the gusset stock',() => {
  const model = solid('Cube',100)
  const g = generateGussets(model,tabs).items[0]
  const [a,b,c] = g.points
  const obstacle = importedSculpture({positions:[a,b,c],triangles:[[0,1,2]]})
  const offset = g.points[3].map((x,i) => (x-a[i])/2)
  for (const v of obstacle.vertices) {
    v.position = [v.position[0]+offset[0],v.position[1]+offset[1],v.position[2]+offset[2]]
  }
  checkInterference([g],obstacle.panels,1)
  expect(g.warning).toMatch(/interference/)
  expect(() => validateGussets([g])).toThrow()
})

it('rejects impossible settings',() => {
  for (const extra of [{contact:0},{count:1.5},{clearance:-1},{relief:NaN},{overrides:{bad:10}}]) {
    expect(gussetError({...gussets,...extra})).toBeTruthy()
  }
})
