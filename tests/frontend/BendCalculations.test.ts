import { calculateBend } from '../../src/sculpture-designer/bendCalculations'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'

const profile = {...defaultMaterial,thickness:2,radius:3,kFactor:0.5}
it('develops a 90 degree bend with a 4 mm neutral radius',() => {
  const bend = calculateBend(90,20,profile)
  expect(bend.allowance).toBeCloseTo(2*Math.PI,9)
  expect(bend.outside).toBeCloseTo(5,9)
  expect(bend.inside).toBeCloseTo(3,9)
  expect(bend.deduction).toBeCloseTo(10-2*Math.PI,9)
  expect(bend.shift).toBeCloseTo(Math.PI-5,9)
  expect(bend.depth).toBeCloseTo(10+2*Math.PI,9)
  expect(calculateBend(-90,20,profile)).toEqual(bend)
})
it('applies a per-bend correction, honors inside reference and leaves flat seams alone',() => {
  const m = {...profile,reference:'Inside' as const,correction:0.25}
  expect(calculateBend(90,20,m).depth).toBeCloseTo(14.25+2*Math.PI,9)
  expect(calculateBend(0,20,m).depth).toBe(20)
  expect(calculateBend(60,20,profile).outside).toBeCloseTo(5/Math.sqrt(3),9)
})
