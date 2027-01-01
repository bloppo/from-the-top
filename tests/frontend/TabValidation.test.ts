import { checkTabs } from '../../src/sculpture-designer/tabValidation'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import type { JoiningTab } from '../../src/sculpture-designer/types'

function square(x:number):JoiningTab {
  return {edgeId:'E'+x,dimensions:defaultTabs.settings,geometry:{area:1,cutDelta:2,hinge:1,
    points:[{x,y:0},{x,y:1},{x:x+1,y:1},{x:x+1,y:0}]}}
}
it('flags both intersecting tabs but allows a shared border',() => {
  const tabs = [square(0),square(0.5),square(1.5)]
  checkTabs(tabs)
  expect(tabs.map(t => !!t.error)).toEqual([true,true,false])
})
