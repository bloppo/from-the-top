import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { ribCut } from '../../src/sculpture-designer/cuttingPatterns'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { gussetCut } from '../../src/sculpture-designer/cuttingPatterns'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'
import { svgDocument } from '../../src/sculpture-designer/svgExport'
import { sheetPatterns, sheetSvg } from '../../src/sculpture-designer/sheetExport'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'

it('escapes stock descriptions in sheet titles',() => {
  const patterns = sheetPatterns([{stock:'A&B',items:[],used:0}],defaultSheet)
  expect(sheetSvg(patterns,defaults.output)).toContain('A&amp;B')
})
import { cuttingPattern } from '../../src/sculpture-designer/cuttingPatterns'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { preparePanels } from '../../src/sculpture-designer/fabricationPatterns'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { solid } from '../../src/sculpture-designer/solids'

it('exports gusset outlines and identifiers at actual size',() => {
  const g = generateGussets(solid('Cube',100),{...defaults.tabs,gussets:{...defaultGussets,enabled:true}}).items[0]
  const xml = new DOMParser().parseFromString(svgDocument([gussetCut(g,'GS01',12,defaults.output)],defaults.output),'image/svg+xml')
  expect(parseFloat(xml.documentElement.getAttribute('width')!)).toBeCloseTo(20*Math.SQRT2+2)
  expect(xml.getElementById('G01-1')?.textContent).toContain('E01')
})

it('writes a metric multi-panel SVG with separate layer groups and escaped labels',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const patterns = preparePanels(model,graph,defaults.tabs).map(p => cuttingPattern(p,'A01',1,graph,defaults.output))
  patterns[0].annotations[0].text = '<test & label>'
  const xml = new DOMParser().parseFromString(svgDocument(patterns,defaults.output),'image/svg+xml')
  expect(xml.querySelector('parsererror')).toBeNull()
  expect(xml.documentElement.getAttribute('width')).toBe('102mm')
  expect(xml.documentElement.getAttribute('viewBox')).toBe('0 0 102 612')
  expect(xml.querySelectorAll('[data-layer="cut"] path')).toHaveLength(6)
  expect(xml.querySelectorAll('[data-layer="fold"]')).toHaveLength(6)
  expect(xml.querySelector('[data-layer="annotations"] text')?.textContent).toBe('<test & label>')
})

it('exports adjusted exterior width and four shifted folds',() => {
  const model = solid('Cube',100)
  const graph = buildAssemblyGraph(model)
  const [p] = preparePanels(model,graph,{...defaults.tabs,settings:{...defaults.tabs.settings,enabled:true},
    material:{...defaultMaterial,enabled:true}})
  const cut = cuttingPattern(p,'A01',1,graph,defaults.output)
  const xml = new DOMParser().parseFromString(svgDocument([cut],defaults.output),'image/svg+xml')
  expect(parseFloat(xml.documentElement.getAttribute('width')!)).toBeCloseTo(102+2*(4+1.05*Math.PI))
  expect(xml.querySelectorAll('[data-layer=fold] path')).toHaveLength(4)
})

it('exports the interior and exterior of a ring in separate closed cuts',() => {
  const data = generateRibs(solid('Cube',100),{...defaults.tabs,ribs:{...defaultRibs,enabled:true,vertical:0,style:'Ring'}})
  const p = ribCut(data.items[0],'RP01',1,defaults.output)
  const xml = new DOMParser().parseFromString(svgDocument([p],defaults.output),'image/svg+xml')
  expect(xml.querySelectorAll('[data-layer=cut] path')).toHaveLength(2)
  expect(xml.documentElement.getAttribute('width')).toBe('98mm')
})
