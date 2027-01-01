import { svgDocument } from '../../src/sculpture-designer/svgExport'
import { cuttingPattern } from '../../src/sculpture-designer/cuttingPatterns'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'
import { preparePanels } from '../../src/sculpture-designer/fabricationPatterns'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { solid } from '../../src/sculpture-designer/solids'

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
