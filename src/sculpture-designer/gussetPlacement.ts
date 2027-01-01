import { edgeLength, scale, subtract } from './geometry'
import type { Edge, GussetGeometry, Point } from './types'

function unit(v:Point) {
  return scale(v,1/Math.hypot(...v))
}

export function placeGusset(edge:Edge,g:GussetGeometry,station:number,stock:number,skin:number) {
  const [a,b] = edge.panels.map(p => p.normal)
  const axis = unit(subtract(edge.end.position,edge.start.position))
  const inward = unit(subtract(scale(a,-1),b))
  const across = unit(subtract(a,b))
  const inset = skin/Math.sin(g.angle*Math.PI/360)
  // Extrude along the shared edge. Both sides of the stock must fit the faces.
  return [-stock/2,stock/2].flatMap(offset => g.outline.map(({x,y}) => {
    const center = subtract(edge.start.position,scale(axis,-station-offset))
    return subtract(subtract(center,scale(inward,-inset-y)),scale(across,-x))
  }))
}

export function automaticStation(edge:Edge,slot:number,count:number) {
  return edgeLength(edge)*slot/(count+1)
}
