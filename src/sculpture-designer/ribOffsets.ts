// @ts-expect-error clipper-lib 6.4.2 ships JavaScript only. Type the used API below.
import clipper from 'clipper-lib'
import type { Point2D } from './types'

// Quantize at 0.00001 mm, well below the fabrication tolerance.
const units = 1e5
type Path = {X:number,Y:number}[]
const ClipperLib:{
  ClipperOffset:new (limit:number) => {
    AddPath(path:Path,join:number,end:number):void
    Execute(output:Path[],delta:number):void
  }
  Clipper:new () => {
    StrictlySimple:boolean
    AddPaths(input:Path[],kind:number,closed:boolean):boolean
    Execute(op:number,out:Path[],subjectFill:number,clipFill:number):boolean
  }
  JoinType:{jtMiter:number}, EndType:{etClosedPolygon:number},
  PolyType:{ptSubject:number,ptClip:number}, PolyFillType:{pftNonZero:number},
  ClipType:{ctDifference:number,ctIntersection:number}
} = clipper
const encode = (path:Point2D[]):Path => path.map(p => ({X:Math.round(p.x*units),Y:Math.round(p.y*units)}))
const decode = (path:Path):Point2D[] => path.map(p => ({x:p.X/units,y:p.Y/units}))

export function signedArea(path:Point2D[]) {
  const origin = path[0]
  return path.reduce((sum,p,i) => {
    const q = path[(i+1)%path.length]
    return sum+(p.x-origin.x)*(q.y-origin.y)-(p.y-origin.y)*(q.x-origin.x)
  },0)/2
}
export function positive(path:Point2D[]) {
  return signedArea(path) < 0 ? [...path].reverse() : path
}
function contours(paths:Path[]) {
  return paths.map(decode).filter(p => p.length >= 3 && Math.abs(signedArea(p)) > 1e-9)
    .sort((a,b) => Math.abs(signedArea(b))-Math.abs(signedArea(a)))
}
export function inset(path:Point2D[],distance:number) {
  const offset = new ClipperLib.ClipperOffset(8)
  offset.AddPath(encode(positive(path)),ClipperLib.JoinType.jtMiter,ClipperLib.EndType.etClosedPolygon)
  const result:Path[] = []
  offset.Execute(result,-distance*units)
  return contours(result)
}
export function clip(subject:Point2D[][],tools:Point2D[][],operation:'difference'|'intersection') {
  if (!tools.length) return operation === 'difference' ? subject : []
  const c = new ClipperLib.Clipper()
  c.StrictlySimple = true
  c.AddPaths(subject.map(encode),ClipperLib.PolyType.ptSubject,true)
  c.AddPaths(tools.map(encode),ClipperLib.PolyType.ptClip,true)
  const out:Path[] = []
  const fill = ClipperLib.PolyFillType.pftNonZero
  if (!c.Execute(operation === 'difference' ? ClipperLib.ClipType.ctDifference : ClipperLib.ClipType.ctIntersection,
    out,fill,fill)) throw new Error('Polygon clipping failed.')
  return contours(out)
}
export function oneContour(paths:Point2D[][],message:string) {
  if (paths.length !== 1 || paths[0].length < 3 || Math.abs(signedArea(paths[0])) < 1e-8) throw new Error(message)
  return positive(paths[0])
}
export function ring(path:Point2D[],width:number) {
  const inner = oneContour(inset(path,width),'Ring opening collapsed or split. Reduce ring width.')
  return [path,inner.reverse()]
}
