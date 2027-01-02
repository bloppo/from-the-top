import { compensateContour } from './kerfCompensation'
import { laserError } from './laserSettings'
import { order, type Layer } from './dxfLayers'
import { checkLayout, type SheetLayout } from './sheetValidation'
import { collide, rotatePoint, type Placement } from './sheetGeometry'
import { validateGussets, validateRibs } from './exportValidation'
import { extents, inside, validateContours } from './toolPathValidation'
import type { CuttingPattern, LaserCutSettings, NestingSettings, Point2D } from './types'

export type ToolPath = {layer:Layer,points:Point2D[],closed:boolean,label?:{text:string,angle:number,size:number}}
export type Drawing = {name:string,width:number,height:number,paths:ToolPath[],quantity:number,stock?:string}
export type LaserSource = {patterns:CuttingPattern[]} | {layout:SheetLayout,sheet:NestingSettings}

function prepare(cut:CuttingPattern,s:LaserCutSettings,placed?:Placement) {
  if (cut.panel.fabrication?.invalid) throw new Error('Invalid glue tabs.')
  if (cut.rib) validateRibs([cut.rib])
  if (cut.gusset) validateGussets([cut.gusset])
  const holes = cut.holes ?? []
  validateContours(cut.outline,holes)
  const kerf = s.compensate ? s.kerf : 0
  if (cut.rib?.slots.some(slot => slot.width<=kerf))
    throw new Error('Kerf would close a rib slot on '+cut.panel.id+'.')
  const outer = compensateContour(cut.outline,kerf,false)
  const inner = holes.map(h => compensateContour(h,kerf,true))
  if (kerf) validateContours(outer,inner)
  const angle = placed?.angle ?? 0
  const anchor = rotatePoint(cut.outline[0],angle)
  const bounds = extents(outer)
  const dx = placed ? placed.outline[0].x-anchor.x : -bounds.x
  const dy = placed ? placed.outline[0].y-anchor.y : -bounds.y
  const project = (p:Point2D) => {
    const q = rotatePoint(p,angle)
    return {x:q.x+dx,y:q.y+dy}
  }
  const outline = outer.map(project)
  const paths:ToolPath[] = []
  if (s.interior) for (const ring of inner) paths.push({layer:'CUT_INNER',points:ring.map(project),closed:true})
  if (s.exterior) paths.push({layer:'CUT_OUTER',points:outline,closed:true})
  if (s.folds) for (const {direction,start,end} of cut.folds) {
    if (!(Math.hypot(end.x-start.x,end.y-start.y)>1e-6)) throw new Error('Invalid score line.')
    const layer = direction==='Mountain' ? 'SCORE_MOUNTAIN' : direction==='Valley' ? 'SCORE_VALLEY' : 'SCORE_FLAT'
    paths.push({layer,points:[project(start),project(end)],closed:false})
  }
  for (const id of cut.identifiers ?? []) {
    if (!(id.edge ? s.edgeIds : s.panelIds)) continue
    if (!inside(id.point,outer) || inner.some(h => inside(id.point,h))) throw new Error('Label outside material. Disable engraving.')
    const size = Math.min(2.5,cut.height/12,cut.width/(id.text.length*2))
    paths.push({layer:'ENGRAVE',points:[project(id.point)],closed:false,label:{text:id.text,angle:id.angle+angle,size}})
  }
  return {outline,paths,...bounds}
}

function finish(d:Drawing) {
  if (!d.paths.length) throw new Error('No selected operations on '+d.name+'.')
  d.paths.sort((a,b) => order.indexOf(a.layer)-order.indexOf(b.layer))
  return d
}

export function toolPaths(source:LaserSource,s:LaserCutSettings):Drawing[] {
  const error = laserError(s)
  if (error) throw new Error(error)
  if ('patterns' in source) {
    if (!source.patterns.length) throw new Error('No cutting patterns.')
    return source.patterns.map(cut => {
      const {width,height,paths} = prepare(cut,s)
      return finish({name:cut.code+'-'+cut.panel.id,quantity:cut.quantity,width,height,paths})
    })
  }
  const {layout,sheet} = source
  if (layout.unplaced.length || !layout.sheets.length) throw new Error('Resolve unplaced parts before export.')
  checkLayout(layout,layout.sheets.flatMap(p => p.items),sheet)
  const {width,height} = sheet
  return layout.sheets.map(({items,stock},i) => {
    const paths:ToolPath[] = []
    const placed = items.map(p => {
      const part = prepare(p.cut,s,p)
      paths.push(...part.paths)
      return {...p,outline:part.outline,...extents(part.outline)}
    }).sort((a,b) => a.x-b.x)
    // The layout gap and margin apply to nominal parts. Check the actual offset
    // paths and the remaining half of the kerf against stock and neighboring cuts.
    const radius = s.compensate ? s.kerf/2 : 0
    const active:Placement[] = []
    for (const p of placed) {
      if (Math.min(p.x,p.y,width-p.x-p.width,height-p.y-p.height)<radius-1e-6)
        throw new Error(p.cut.panel.id+' exceeds stock. Increase the sheet margin.')
      const gap = 2*radius+1e-6
      for (let n=active.length-1;n>=0;n--) {
        const q = active[n]
        if (q.x+q.width+gap<p.x) active.splice(n,1)
        else if (collide(p,q,gap)) throw new Error('Cuts overlap near '+p.cut.panel.id+'. Increase the sheet gap.')
      }
      active.push(p)
    }
    const doc = finish({name:'sheet-'+(i+1),quantity:1,width,height,paths,stock})
    if (s.reference) paths.unshift({layer:'REFERENCE',closed:true,points:[{x:0,y:0},{x:width,y:0},{x:width,y:height},{x:0,y:height}]})
    return doc
  })
}
