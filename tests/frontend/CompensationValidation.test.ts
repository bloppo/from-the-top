import { materialError } from '../../src/sculpture-designer/compensationValidation'
import { calculateBend } from '../../src/sculpture-designer/bendCalculations'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'

it.each([{thickness:0},{radius:-1},{kFactor:-0.1},{kFactor:1.1},{correction:Infinity},{name:'Unknown'}])('rejects %o',bad => {
  expect(materialError({...defaultMaterial,...bad})).toBeTruthy()
})
it('rejects impossible development',() => {
  expect(() => calculateBend(180,10,defaultMaterial)).toThrow(/angle/)
  expect(() => calculateBend(90,1,defaultMaterial)).toThrow(/short/)
  expect(() => calculateBend(90,10,{...defaultMaterial,correction:-10})).toThrow(/allowance/)
})
