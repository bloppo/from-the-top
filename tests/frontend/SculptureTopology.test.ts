import { icosahedron } from '../../src/sculpture-designer/icosahedron'
import { adjacent } from '../../src/sculpture-designer/topology'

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
