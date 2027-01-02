import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { ribCut } from '../../src/sculpture-designer/cuttingPatterns'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { generateGussets } from '../../src/sculpture-designer/gussetGeneration'
import { gussetCut } from '../../src/sculpture-designer/cuttingPatterns'
import { solid } from '../../src/sculpture-designer/solids'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { printLayout } from '../../src/sculpture-designer/printLayout'
import { defaultOutput } from '../../src/sculpture-designer/exportSettings'
import type { CuttingPattern } from '../../src/sculpture-designer/types'
import { sheetPatterns } from '../../src/sculpture-designer/sheetExport'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'

it('tiles stock at its full physical size',() => {
  const patterns = sheetPatterns([{stock:'Card',used:0,items:[]}],defaultSheet)
  const layout = printLayout(patterns,defaultOutput)
  expect(layout.count).toBeGreaterThan(1)
  expect(layout.sheet(layout.count-1).pattern.width).toBe(600)
})

it('paginates panel and support sheets together',() => {
  const g = generateGussets(solid('Cube',100),{...defaultTabs,gussets:{...defaultGussets,enabled:true}}).items[0]
  const layout = printLayout([pattern(50,60),gussetCut(g,'GS01',1,defaultOutput)],defaultOutput)
  expect(layout.sheet(1).pattern.gusset?.id).toBe(g.id)
})

const pattern = (width:number,height:number) => ({width,height} as CuttingPattern)

it('chooses landscape when it avoids a split and keeps millimeter units',() => {
  const layout = printLayout([pattern(220,110)],defaultOutput)
  expect(layout.width).toBe(279.4)
  expect(layout.height).toBe(215.9)
  expect(layout.count).toBe(1)
})
it('places matching crosses across ten millimeters of overlap and indexes multiple patterns',() => {
  const layout = printLayout([pattern(350,400),pattern(20,20)],{...defaultOutput,paper:'A4',orientation:'Portrait'})
  expect(layout.count).toBe(5)
  expect(layout.tiled).toBe(1)
  const [a,b,c] = [0,1,2].map(layout.sheet)
  expect(b.x-a.x).toBe(layout.w-10)
  expect(c.y-a.y).toBe(layout.h-10)
  expect(a.marks[0].x+a.x).toBe(b.marks[0].x+b.x)
  expect(layout.sheet(4).pattern.width).toBe(20)
})
it('rejects impossible margins and empty selections',() => {
  expect(() => printLayout([],{...defaultOutput})).toThrow()
  expect(() => printLayout([pattern(10,10)],{...defaultOutput,margin:200})).toThrow()
})

it('tiles oversized rib contours at actual size',() => {
  const data = generateRibs(solid('Cube',500),{...defaultTabs,ribs:{...defaultRibs,enabled:true}})
  const p = ribCut(data.items[0],'RP01',1,defaultOutput)
  expect(printLayout([p],defaultOutput).count).toBeGreaterThan(1)
})
