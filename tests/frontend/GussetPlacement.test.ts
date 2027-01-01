import { dot,subtract } from '../../src/sculpture-designer/geometry'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const gussets = {...defaultGussets,enabled:true}
const tabs = {...defaultTabs,gussets}

it('places the stock on the actual inner planes with independently chosen thickness',() => {
  const model = solid('Icosahedron',100)
  const result = generateGussets(model,{...tabs,material:{...defaultMaterial,thickness:2},
    gussets:{...gussets,inherit:false,thickness:3}})
  for (const g of result.items) {
    const [a,b] = g.edge.panels
    expect(g.station).toBeCloseTo(50)
    expect(Math.hypot(...subtract(g.points[3],g.points[0]))).toBeCloseTo(3)
    for (const i of [1,2,4,5]) expect(dot(subtract(g.points[i],g.edge.start.position),a.normal)).toBeCloseTo(-2)
    for (const i of [0,2,3,5]) expect(dot(subtract(g.points[i],g.edge.start.position),b.normal)).toBeCloseTo(-2)
  }
})
