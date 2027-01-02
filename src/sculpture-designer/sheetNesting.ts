import { collide, orient, type Part } from './sheetGeometry'
import { checkLayout, type SheetLayout, type StockSheet } from './sheetValidation'
import { sheetError } from './sheetSettings'
import type { NestingSettings } from './types'

type Candidate = {x:number,y:number,blocked?:string}
type Bin = StockSheet & {anchors:Candidate[]}

function place(bin:Bin,variants:ReturnType<typeof orient>[],s:NestingSettings,shape:string) {
  const right = s.width-s.margin, bottom = s.height-s.margin
  for (const anchor of bin.anchors) {
    // Adding parts can never free a blocked position for an identical contour.
    if (anchor.blocked===shape) continue
    const {x,y} = anchor
    for (const variant of variants) {
      if (variant.width+x>right+1e-8 || variant.height+y>bottom+1e-8) continue
      const p = variant.at(x,y)
      if (bin.items.some(q => collide(p,q,s.gap))) continue
      bin.items.push(p)
      bin.used+=p.area
      // Retain the frontier, including staggered positions for inverted triangular panels.
      const next = x+p.width+s.gap, below = y+p.height+s.gap
      const anchors = bin.anchors.filter(a => a.x!==x || a.y!==y)
      anchors.push({x:next,y},{x,y:below},{x:s.margin,y:below},{x:next,y:s.margin})
      if (p.outline.length===3) anchors.push({x:x+p.width/2+2*s.gap,y},{x,y:y+p.height/2+2*s.gap})
      const seen = new Set<string>()
      bin.anchors = anchors.filter(a => {
        const key = a.x.toFixed(6)+','+a.y.toFixed(6)
        if (seen.has(key) || a.x>=right || a.y>=bottom) return false
        seen.add(key)
        return true
      }).sort((a,b) => a.y-b.y || a.x-b.x)
      return true
    }
    anchor.blocked = shape
  }
  return false
}

function pack(parts:Part[],s:NestingSettings,angles:number[],progress:(n:number)=>void):SheetLayout {
  const sheets:Bin[] = [], unplaced:string[] = []
  const groups = new Map<string,Bin[]>()
  parts.forEach((part,i) => {
    if (!(i%20)) progress(i)
    const variants = angles.map(a => orient(part,a)).filter(v =>
      v.width<=s.width-2*s.margin+1e-8 && v.height<=s.height-2*s.margin+1e-8)
    if (!variants.length) { unplaced.push(part.cut.panel.id); return }
    const stock = part.stock
    const bins = groups.get(stock) ?? []
    const shape = JSON.stringify(part.cut.outline)
    if (bins.some(bin => place(bin,variants,s,shape))) return
    const bin:Bin = {stock,items:[],used:0,anchors:[{x:s.margin,y:s.margin}]}
    if (!place(bin,variants,s,shape)) throw new Error('Failed to start sheet.')
    sheets.push(bin)
    bins.push(bin)
    groups.set(stock,bins)
  })
  return {sheets:sheets.map(({stock,items,used}) => ({stock,items,used})),unplaced}
}

export function nest(parts:Part[],s:NestingSettings,progress:(percent:number)=>void=()=>{}) {
  const error = sheetError(s)
  if (error) throw new Error(error)
  const sorted = [...parts].sort((a,b) => b.cut.width*b.cut.height-a.cut.width*a.cut.height)
  const angles = s.grainLocked ? [0,180] : [0,180,90,270]
  const first = pack(sorted,s,angles,i => progress(Math.floor(45*i/parts.length)))
  sorted.sort((a,b) => b.cut.height-a.cut.height)
  const second = pack(sorted,s,[...angles].reverse(),i => progress(45+Math.floor(45*i/parts.length)))
  const best = second.sheets.length<first.sheets.length ? second : first
  progress(95)
  checkLayout(best,parts,s)
  progress(100)
  return best
}
