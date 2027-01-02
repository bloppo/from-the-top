import { clip, signedArea } from './ribOffsets'
import type { CuttingPattern, Point2D } from './types'

export type Part = {cut:CuttingPattern,stock:string}
export type Placement = Part & {x:number,y:number,width:number,height:number,angle:number,
  outline:Point2D[],transform:string,area:number}

export function rotatePoint({x,y}:Point2D,angle:number) {
  return angle===90 ? {x:-y,y:x} : angle===180 ? {x:-x,y:-y} : angle===270 ? {x:y,y:-x} : {x,y}
}

export function orient(part:Part,angle:number) {
  const {outline,holes=[]} = part.cut
  const points = outline.map(p => rotatePoint(p,angle))
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  const left = Math.min(...xs), top = Math.min(...ys)
  const width = Math.max(...xs)-left, height = Math.max(...ys)-top
  const area = Math.abs(signedArea(outline))-holes.reduce((n,h) => n+Math.abs(signedArea(h)),0)
  if (!(area>0) || !Number.isFinite(width+height+area)) throw new Error('Invalid part '+part.cut.panel.id)
  return {width,height,at(x:number,y:number):Placement {
    const tx = x-left, ty = y-top
    return {...part,x,y,width,height,angle,area,transform:'translate('+tx+' '+ty+') rotate('+angle+')',
      outline:points.map(p => ({x:p.x+tx,y:p.y+ty}))}
  }}
}

function near(a:Point2D[],b:Point2D[],limit:number) {
  return a.some(p => b.some((q,i) => {
    const r = b[(i+1)%b.length], dx = r.x-q.x, dy = r.y-q.y
    const t = Math.max(0,Math.min(1,((p.x-q.x)*dx+(p.y-q.y)*dy)/(dx*dx+dy*dy || 1)))
    return (p.x-q.x-t*dx)**2+(p.y-q.y-t*dy)**2 < limit**2
  }))
}

// Solid outer contours deliberately reserve holes for their parent part.
export function collide(a:Placement,b:Placement,gap:number) {
  const limit = gap-1e-8
  if (a.x+a.width+limit<=b.x || b.x+b.width+limit<=a.x ||
      a.y+a.height+limit<=b.y || b.y+b.height+limit<=a.y) return false
  if (limit>0 && (near(a.outline,b.outline,limit)||near(b.outline,a.outline,limit))) return true
  return clip([a.outline],[b.outline],'intersection').length>0
}
