import { blank, matches, panelCount, restore, serialize } from '../../src/sculpture-designer/persistence'
import { solidNames } from '../../src/sculpture-designer/types'
import { solid } from '../../src/sculpture-designer/solids'

it.each(solidNames)('restores %s parameters and panel counts', name => {
  for (const frequency of [1,2,3,4]) {
    const original = serialize(name, 137.5, {frequency,projection:'Spherical',preserveDiameter:true},
      {edges:false,labels:true,surfaces:true,separation:40,isolated:true})
    const saved = restore(JSON.parse(JSON.stringify(original)))
    expect(saved.display.isolated).toBe(false)
    expect(matches(serialize(saved.name,saved.length,saved.settings,saved.display),original)).toBe(true)
    expect(solid(saved.name,saved.length,saved.settings).panels).toHaveLength(panelCount(original))
  }
})

it('rejects corrupt data and future formats', () => {
  expect(() => restore({...blank,frequency:0})).toThrow()
  expect(() => restore(JSON.parse('{"geometryVersion":2}'))).toThrow()
})
