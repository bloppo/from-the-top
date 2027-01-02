import { simplifyLoop } from '../../src/sculpture-designer/contourSimplification'

it('removes sub-tolerance detail while keeping the corners',() => {
  const points=[{x:0,y:0},{x:5,y:.05},{x:10,y:0},{x:10,y:10},{x:0,y:10}]
  expect(simplifyLoop(points,.1)).toHaveLength(4)
  expect(simplifyLoop(points,0)).toEqual(points)
})
