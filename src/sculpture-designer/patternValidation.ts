import { area, edgeLength, interiorAngles } from './geometry'
import type { FlatPanel, Panel } from './types'

export function validatePattern(panel: Panel, flat: FlatPanel) {
  const fail = () => { throw new Error('Could not verify the flat outline of ' + panel.id + '.') }
  const count = panel.vertices.length
  if (flat.id !== panel.id || count < 3 || flat.vertices.length !== count || flat.edges.length !== count ||
      !(flat.width > 0 && flat.height > 0 && flat.area > 0)) fail()
  const span = Math.max(flat.width,flat.height)
  const precision = span * 1e-9
  const angles = interiorAngles(panel)
  let twiceArea = 0
  for (let i=0;i<count;i++) {
    const a = flat.vertices[i], b = flat.vertices[(i+1)%count]
    const source = panel.boundary[i]
    const edge = flat.edges[i]
    const length = Math.hypot(b.x-a.x,b.y-a.y)
    if (a.id !== panel.vertices[i].id || edge.id !== source.edge.id || edge.start !== a || edge.end !== b ||
        a.id !== (source.reversed ? source.edge.end : source.edge.start).id ||
        !Number.isFinite(length + a.angle + edge.length) || Math.abs(length-edgeLength(source.edge)) > precision ||
        Math.abs(length-edge.length) > precision || Math.abs(a.angle-angles[i]) > 1e-5) fail()
    twiceArea += a.x*b.y - a.y*b.x
  }
  if (Math.abs(twiceArea/2-flat.area) > precision*span ||
      Math.abs(flat.area-area(panel)) > precision*span) fail()
}
