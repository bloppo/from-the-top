import { validateContours } from '../../src/sculpture-designer/toolPathValidation'
const square = [{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]
it('rejects invalid rings, touching holes and repeated paths',() => {
  const hole = square.map(p => ({x:2+p.x/4,y:2+p.y/4}))
  expect(() => validateContours(square,[hole])).not.toThrow()
  expect(() => validateContours(square,[hole,hole])).toThrow(/Duplicate/)
  expect(() => validateContours(square,[square])).toThrow(/exterior/)
  expect(() => validateContours(square.slice(0,2),[])).toThrow(/incomplete/)
  expect(() => validateContours([...square,square[0]],[])).toThrow()
  expect(() => validateContours([square[0],square[2],square[1],{x:0,y:4}],[])).toThrow(/intersecting/)
})
