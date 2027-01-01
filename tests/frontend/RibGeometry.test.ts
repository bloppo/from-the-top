import { solidNames, type Point } from '../../src/sculpture-designer/types'
import { importedSculpture } from '../../src/sculpture-designer/meshNormalization'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { generateRibs } from '../../src/sculpture-designer/ribGeneration'
import { solid } from '../../src/sculpture-designer/solids'

const ribs = {...defaultRibs,enabled:true}
const tabs = {...defaultTabs,ribs}

it.each([...solidNames])('sections %s through center vertices and edges',name => {
  const data = generateRibs(solid(name,100),tabs)
  expect(data.error).toBeUndefined()
  expect(data.items).toHaveLength(2)
  for (const r of data.items) {
    expect(r.issues).toEqual([])
    expect(r.area).toBeGreaterThan(0)
    expect(r.slots).toHaveLength(1)
  }
})
it('handles a closed triangulated import and rejects an open one',() => {
  const model = solid('Icosahedron',100)
  const positions = model.vertices.map(v => v.position)
  const triangles = model.panels.map(p => p.vertices.map(v => model.vertices.indexOf(v)) as Point)
  expect(generateRibs(importedSculpture({positions,triangles}),tabs).items[0].issues).toEqual([])
  const open = importedSculpture({positions,triangles:triangles.slice(1)})
  expect(generateRibs(open,tabs).items[0].issues[0]).toMatch(/Open mesh/)
})
it('accounts for panel gauge and clearance at both ends of a cube',() => {
  const data = generateRibs(solid('Cube',100),tabs)
  expect(data.items[0].width).toBeCloseTo(96)
  expect(data.items[0].height).toBeCloseTo(96)
})
