import { ribPlanes,toWorld } from '../../src/sculpture-designer/ribPlacement'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { solid } from '../../src/sculpture-designer/solids'

it('spaces planes from the model origin and preserves removed slots',() => {
  const {planes,removed} = ribPlanes(solid('Cube',120),{...defaultRibs,horizontal:2,transverse:1,
    overrides:{RH01:null,RV01:-10}},2)
  expect(removed).toEqual(['RH01'])
  expect(planes[0].station).toBeCloseTo(20)
  expect(planes[1].station).toBe(-10)
  expect(planes[2].thickness).toBe(2)
  expect(toWorld(planes[2],{x:3,y:4})).toEqual([0,3,4])
})
