import { ring,signedArea } from '../../src/sculpture-designer/ribOffsets'

it('subtracts a correctly wound interior contour and rejects collapse',() => {
  const square = [{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}]
  const paths = ring(square,10)
  expect(signedArea(paths[1])).toBeCloseTo(-6400)
  expect(() => ring(square,51)).toThrow(/collapsed/)
})
