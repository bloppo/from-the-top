import { bounds } from './geometry'
import type { Point, Point2D, RibPlane, RibSettings, Sculpture } from './types'

export const orientations = [
  {name:'Horizontal',key:'horizontal',prefix:'RH',axis:1,u:0,v:2},
  {name:'Vertical',key:'vertical',prefix:'RV',axis:2,u:0,v:1},
  {name:'Transverse',key:'transverse',prefix:'RT',axis:0,u:1,v:2}
] as const

export function ribPlanes(model:Sculpture,s:RibSettings,skin:number) {
  const {center,size} = bounds(model.vertices.map(v => v.position))
  const planes:RibPlane[] = [], removed:string[] = []
  for (const {key,axis,u,v,prefix} of orientations) {
    const count = s[key]
    for (let i=1;i<=count;i++) {
      const id = prefix+String(i).padStart(2,'0')
      const override = s.overrides[id]
      if (override === null) { removed.push(id); continue }
      const station = override ?? center[axis]+size[axis]*(i/(count+1)-0.5)
      planes.push({id,axis,u,v,station,thickness:s.inherit ? skin : s.thickness})
    }
  }
  return {planes,removed}
}

export function toWorld(r:RibPlane,p:Point2D,offset=0):Point {
  const point:Point = [0,0,0]
  point[r.axis] = r.station+offset
  point[r.u] = p.x
  point[r.v] = p.y
  return point
}
