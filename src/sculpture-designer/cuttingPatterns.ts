import { localPaths } from './ribPatterns'
import type { Gusset, Rib } from './types'
import { validateOutline } from './exportValidation'
import type { AssemblyGraph, CuttingPattern, ExportSettings, FlatPanel, Point2D } from './types'

export function ribCut(r:Rib,code:string,quantity:number,o:ExportSettings):CuttingPattern {
  const [outline,...holes] = localPaths(r)
  const annotations:CuttingPattern['annotations'] = []
  let best = 0, point = {x:0,y:0}
  // Choose a wide solid interval so the ID stays out of openings and slots.
  for (let i=1;i<20;i++) {
    const y = r.height*i/20
    const hits:number[] = []
    for (const path of [outline,...holes]) path.forEach((a,j) => {
      const b = path[(j+1)%path.length]
      if ((a.y > y) !== (b.y > y)) hits.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y))
    })
    hits.sort((a,b) => a-b)
    for (let k=1;k<hits.length;k+=2) {
      const score = (hits[k]-hits[k-1])*(1-Math.abs(i-10)/30)
      if (score > best) { best = score; point = {x:(hits[k]+hits[k-1])/2,y} }
    }
  }
  const text = [o.panelIds && r.id,o.dimensions && r.width.toFixed(2)+' × '+r.height.toFixed(2)+' mm'].filter(Boolean).join(' · ')
  if (text) annotations.push({point,text,angle:0})
  return {identifiers:[{point,text:r.id,angle:0,edge:false}],rib:r,panel:{id:r.id,area:r.area},code,quantity,width:r.width,height:r.height,outline,holes,annotations,folds:[]}
}

export function gussetCut(g:Gusset,code:string,quantity:number,o:ExportSettings):CuttingPattern {
  const {width,height,outline,area,angle,contact} = g.geometry
  const points = outline.map(p => ({x:p.x+width/2,y:p.y-outline[2].y}))
  const annotations:CuttingPattern['annotations'] = []
  const label = (text:string,y:number) => annotations.push({point:{x:width/2,y:height*y},text,angle:0})
  if (o.panelIds) label(g.id,0.46)
  if (o.edgeIds) label(g.edge.id+' · '+g.edge.panels.map(p => p.id).join('/'),0.65)
  if (o.dimensions) label(angle.toFixed(2)+'° · '+contact+' mm',0.84)
  const identifiers = [g.id,g.edge.id].map((text,i) => ({
    point:{x:width/2,y:height*(i ? .65 : .46)},text,angle:0,edge:!!i
  }))
  return {identifiers,panel:{id:g.id,area},gusset:g,code,quantity,width,height,outline:points,annotations,folds:[]}
}

export function cuttingPattern(panel:FlatPanel,code:string,quantity:number,graph:AssemblyGraph,o:ExportSettings):CuttingPattern {
  validateOutline(panel)
  const f = panel.fabrication
  const {width,height} = f ?? panel
  // Convert the upward Y axis to SVG coordinates without mirroring the physical pattern.
  const project = (p:Point2D) => ({x:p.x-(f?.minX ?? 0),y:height+(f?.minY ?? 0)-p.y})
  const outline = (f?.outline ?? panel.vertices).map(project)
  const folds:CuttingPattern['folds'] = [], annotations:CuttingPattern['annotations'] = []
  const vertices = panel.vertices.map(project)
  const center = vertices.reduce((sum,p) => ({x:sum.x+p.x/vertices.length,y:sum.y+p.y/vertices.length}),{x:0,y:0})
  const identifiers = [{point:center,text:panel.id,angle:0,edge:false}]
  if (o.panelIds) annotations.push({point:center,text:panel.id,angle:0})
  panel.edges.forEach((edge,i) => {
    const tab = f?.tabs[i]
    if (tab) {
      const joint = graph.byEdge.get(edge.id)?.instruction
      if (!joint || !tab.geometry) throw new Error('Missing hinge for '+edge.id)
      const points = tab.geometry.points
      const [start,end] = tab.geometry.fold ?? [points[0],points[3]]
      folds.push({start:project(start),end:project(end),direction:joint.direction})
    }
    const a = vertices[i], b = vertices[(i+1)%vertices.length]
    const mid = {x:(a.x+b.x)/2,y:(a.y+b.y)/2}
    const point = {x:mid.x*.78+center.x*.22,y:mid.y*.78+center.y*.22}
    const angle = Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
    identifiers.push({point,text:edge.id,angle,edge:true})
    if (!o.edgeIds && !o.dimensions) return
    const text = [o.edgeIds && edge.id,o.dimensions && edge.length.toFixed(2)+' mm'].filter(Boolean).join(' ')
    annotations.push({point,text,angle:angle > 90 ? angle-180 : angle < -90 ? angle+180 : angle})
  })
  return {identifiers,panel,code,quantity,width,height,outline,folds,annotations}
}
