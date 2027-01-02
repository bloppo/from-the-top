import { collide, type Placement, type Part } from './sheetGeometry'
import type { NestingSettings } from './types'

export type StockSheet = {stock:string,items:Placement[],used:number}
export type SheetLayout = {sheets:StockSheet[],unplaced:string[]}

export function checkLayout(layout:SheetLayout,parts:Part[],s:NestingSettings) {
  const remaining = new Set(parts.map(p => p.cut.panel.id))
  if (remaining.size!==parts.length) throw new Error('Duplicate part identifiers.')
  for (const id of layout.unplaced) if (!remaining.delete(id)) throw new Error('Unknown unplaced part.')
  for (const sheet of layout.sheets) {
    const active:Placement[] = []
    for (const p of [...sheet.items].sort((a,b) => a.x-b.x)) {
      if (!remaining.delete(p.cut.panel.id) || sheet.stock!==p.stock || p.angle%(s.grainLocked ? 180 : 90) ||
          p.x<s.margin-1e-8 || p.y<s.margin-1e-8 || p.x+p.width>s.width-s.margin+1e-8 ||
          p.y+p.height>s.height-s.margin+1e-8) throw new Error('Invalid placement for '+p.cut.panel.id)
      for (let i=active.length-1;i>=0;i--) {
        const q = active[i]
        if (q.x+q.width+s.gap<=p.x) active.splice(i,1)
        else if (collide(p,q,s.gap)) throw new Error('Insufficient clearance for '+p.cut.panel.id)
      }
      active.push(p)
    }
  }
  if (remaining.size) throw new Error('Missing parts.')
}
