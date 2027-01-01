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

it('restores version 2 geometry and detects scale changes', () => {
  const imported = JSON.parse(JSON.stringify({geometryVersion:2,modelType:'Imported',unit:'mm',filename:'test.obj',
    format:'OBJ',options:{scale:1,units:'mm',mergeVertices:true,center:false},display:blank.display,
    mesh:{positions:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]]}}))
  expect(restore(imported).imported).toEqual(imported)
  expect(matches(imported,JSON.parse(JSON.stringify(imported)))).toBe(true)
  expect(panelCount(imported)).toBe(1)
  expect(matches(imported,{...imported,options:{...imported.options,scale:2}})).toBe(false)
})

it('rejects corrupt data and future formats', () => {
  expect(() => restore({...blank,frequency:0})).toThrow()
  expect(() => restore(JSON.parse('{"geometryVersion":2}'))).toThrow()
})
