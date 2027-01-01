import { icosahedron } from '../../src/sculpture-designer/icosahedron'
import { adjacent } from '../../src/sculpture-designer/topology'

import { solid } from '../../src/sculpture-designer/solids'

it('preserves shared vertex identities across subdivided cube boundaries', () => {
  const cube = solid('Cube',10,{frequency:2,projection:'Flat',preserveDiameter:true})
  const seams = cube.edges.filter(e => e.panels[0].basePanelId !== e.panels[1].basePanelId)
  expect(seams).toHaveLength(24)
  for (const edge of seams) expect(edge.panels[1].vertices).toContain(edge.start)
})

it('keeps diagonals out of polygon boundaries and adjacency', () => {
  for (const name of ['Cube','Dodecahedron'] as const) {
    for (const p of solid(name, 100).panels) {
      expect(new Set(adjacent(p)).size).toBe(p.vertices.length)
      for (const other of adjacent(p)) expect(adjacent(other)).toContain(p)
    }
  }
})

it('builds a closed oriented icosahedron', () => {
  const { vertices, panels, edges, joints } = icosahedron(100)
  expect([vertices.length, panels.length, edges.length, joints.length]).toEqual([12,20,30,30])
  expect(vertices.length - edges.length + panels.length).toBe(2)
  for (const v of vertices) expect(edges.filter(e => e.start === v || e.end === v)).toHaveLength(5)
  for (const { edge, fold } of joints) {
    expect(fold).toBe('Mountain')
    expect(edge.panels).toHaveLength(2)
    expect(edge.panels.flatMap(p => p.boundary.filter(b => b.edge === edge).map(b => b.reversed)))
      .toEqual([false, true])
  }
  for (const panel of panels) {
    expect(new Set(adjacent(panel)).size).toBe(3)
    for (const neighbor of adjacent(panel)) expect(adjacent(neighbor)).toContain(panel)
  }
})
