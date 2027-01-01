import { defaultMaterial, preset, profiles } from '../../src/sculpture-designer/materialProfiles'
import { materialError } from '../../src/sculpture-designer/compensationValidation'

it('provides editable estimates and leaves compensation off initially',() => {
  expect(defaultMaterial.enabled).toBe(false)
  for (const name of Object.keys(profiles) as (keyof typeof profiles)[]) {
    const material = preset(name,defaultMaterial)
    expect(materialError(material)).toBeUndefined()
    expect(material.name).toBe(name)
  }
  expect(preset('Custom',{...defaultMaterial,thickness:4}).thickness).toBe(4)
})
