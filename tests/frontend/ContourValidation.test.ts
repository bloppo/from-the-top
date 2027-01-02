import { validateRegions } from '../../src/sculpture-designer/contourValidation'

const outer=[{x:0,y:0},{x:6,y:0},{x:6,y:6},{x:0,y:6}]
it('rejects crossing, touching and over-budget regions',() => {
  expect(() => validateRegions([{outer:[outer[0],outer[2],outer[1],outer[3]],holes:[]}])).toThrow()
  expect(() => validateRegions([{outer,holes:[]},{outer:outer.map(p => ({...p,x:p.x+6})),holes:[]}])).toThrow(/touch/)
  expect(() => validateRegions([{outer:Array(2600).fill(outer[0]),holes:[]}])).toThrow(/10,000/)
})
