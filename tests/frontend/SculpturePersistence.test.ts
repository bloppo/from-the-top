import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { blank, matches, panelCount, restore, serialize } from '../../src/sculpture-designer/persistence'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { defaultLaser } from '../../src/sculpture-designer/laserSettings'
import { generateRelief } from '../../src/sculpture-designer/imageGeneration'
import { defaultImageSettings } from '../../src/sculpture-designer/imageSettings'
import { defaultSilhouette } from '../../src/sculpture-designer/silhouetteSettings'
import { generateSilhouette } from '../../src/sculpture-designer/silhouetteGeneration'

it('tracks changed silhouette settings and rejects invalid saved metadata',() => {
  const {design}=generateSilhouette({filename:'shape.png',format:'PNG',width:1,height:1,
    widthPixels:1,heightPixels:1,pixels:new Uint8ClampedArray([0,0,0,255])},defaultSilhouette)
  const generation={method:'Silhouette' as const,widthPixels:1,heightPixels:1,settings:{...defaultSilhouette,threshold:140}}
  expect(matches(design,{...design,generation})).toBe(false)
  generation.settings.threshold=300
  expect(() => restore({...design,generation})).toThrow(/silhouette/)
})

it('checks relief source settings on restore and compares them independently from geometry',() => {
  const {design} = generateRelief({filename:'photo.webp',format:'WEBP',widthPixels:1,heightPixels:1,
    width:1,height:1,pixels:new Uint8ClampedArray([0,0,0,255])},{...defaultImageSettings,resolution:2})
  const generation = {...design.generation!,heightPixels:3}
  expect(matches(design,{...design,generation})).toBe(false)
  expect(() => restore({...design,generation:undefined})).toThrow(/relief/)
  expect(() => restore({...design,filename:'photo.png'})).toThrow(/relief/)
})

it('loads old designs and detects measured laser settings',() => {
  expect(matches(blank,{...blank,fabrication:{...defaults,laser:defaultLaser}})).toBe(true)
  const laser = {...defaultLaser,compensate:true,kerf:.2}
  const design = {...blank,fabrication:{...defaults,laser}}
  expect(matches(blank,design)).toBe(false)
  expect(restore(design).fabrication.laser).toEqual(laser)
})

it('normalizes legacy sheet defaults and tracks custom stock',() => {
  expect(matches(blank,{...blank,fabrication:{...defaults,sheet:defaultSheet}})).toBe(true)
  const custom = {...blank,fabrication:{...defaults,sheet:{...defaultSheet,width:710}}}
  expect(matches(blank,custom)).toBe(false)
  expect(restore(custom).fabrication.sheet?.width).toBe(710)
})
import { solidNames } from '../../src/sculpture-designer/types'
import { solid } from '../../src/sculpture-designer/solids'

it('defaults old designs to disabled and detects station changes',() => {
  const gussets = {...defaultGussets,enabled:true,overrides:{'G01-1':36,'G02-1':null}}
  const saved = {...blank,fabrication:{...defaults,tabs:{...defaults.tabs,gussets}}}
  expect(restore(blank).fabrication.tabs.gussets.enabled).toBe(false)
  expect(matches(saved,blank)).toBe(false)
  expect(restore(JSON.parse(JSON.stringify(saved))).fabrication.tabs.gussets).toEqual(gussets)
  gussets.count = -1
  expect(() => restore(saved)).toThrow()
})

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

it('restores legacy defaults, tab overrides and printing preferences',() => {
  expect(restore(blank).fabrication.tabs.material).toEqual(defaultMaterial)
  const fabrication = {output:{...defaults.output,margin:13},tabs:{settings:{...defaults.tabs.settings,enabled:true},
    overrides:{E01:{owner:'P05',dimensions:defaults.tabs.settings},E02:{owner:null}}}}
  const saved = {...blank,fabrication}
  expect(matches(saved,blank)).toBe(false)
  expect(restore(JSON.parse(JSON.stringify(saved))).fabrication).toMatchObject(fabrication)
  fabrication.tabs.overrides.E01.owner = 'P19'
  expect(() => restore(saved)).toThrow(/tab assignment/)
})

it('restores version 2 geometry and detects scale changes', () => {
  const imported = JSON.parse(JSON.stringify({geometryVersion:2,modelType:'Imported',unit:'mm',filename:'test.obj',
    format:'OBJ',options:{scale:1,units:'mm',mergeVertices:true,center:false},display:blank.display,
    mesh:{positions:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]]}}))
  expect(restore(imported).imported).toEqual(imported)
  expect(matches(imported,JSON.parse(JSON.stringify(imported)))).toBe(true)
  expect(panelCount(imported)).toBe(1)
  expect(matches(imported,{...imported,options:{...imported.options,scale:2}})).toBe(false)
  const simplification = {originalPanels:20,resultPanels:1,estimatedPercent:0.3,
    settings:{targetPanels:1,errorPercent:1,preserveBoundaries:false}}
  const reduced = {...imported,simplification}
  expect(restore(JSON.parse(JSON.stringify(reduced))).imported).toEqual(reduced)
  expect(matches(reduced,imported)).toBe(false)
  expect(() => restore({...reduced,simplification:{...simplification,resultPanels:2}})).toThrow()
})

it('rejects corrupt data and future formats', () => {
  expect(() => restore({...blank,frequency:0})).toThrow()
  expect(() => restore(JSON.parse('{"geometryVersion":2}'))).toThrow()
})

it('detects, validates and restores custom stock',() => {
  const material = {...defaultMaterial,enabled:true,correction:0.35}
  const saved = {...blank,fabrication:{...defaults,tabs:{...defaults.tabs,material}}}
  expect(matches(saved,blank)).toBe(false)
  expect(restore(saved).fabrication.tabs.material).toEqual(material)
  material.thickness = -2
  expect(() => restore(saved)).toThrow(/Thickness/)
})

it('restores rib overrides and leaves older designs disabled',() => {
  const ribs = {...defaultRibs,enabled:true,overrides:{RH01:10,RV01:null}}
  const saved = {...blank,fabrication:{...defaults,tabs:{...defaults.tabs,ribs}}}
  expect(restore(blank).fabrication.tabs.ribs.enabled).toBe(false)
  expect(matches(saved,blank)).toBe(false)
  expect(restore(JSON.parse(JSON.stringify(saved))).fabrication.tabs.ribs).toEqual(ribs)
  ribs.horizontal = -1
  expect(() => restore(saved)).toThrow()
})
