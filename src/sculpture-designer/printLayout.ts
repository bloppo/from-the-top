import { papers } from './exportSettings'
import type { CuttingPattern, PrintSettings } from './types'

const overlap = 10
export const batchSize = 100
export function printLayout(patterns:CuttingPattern[],settings:PrintSettings) {
  const [short,long] = papers[settings.paper]
  const {margin,calibration} = settings
  if (!patterns.length || !Number.isFinite(margin) || margin < 0 || margin > 70) throw new Error('Invalid page settings.')
  function plan(landscape:boolean) {
    const width = landscape ? long : short, height = landscape ? short : long
    const top = margin+(calibration ? 30 : 10)
    const w = width-2*margin, h = height-margin-top
    if (Math.min(w,h) <= overlap) throw new Error('Margins leave no room for the pattern.')
    const dx = w-overlap, dy = h-overlap
    let count = 0, tiled = 0
    const entries = patterns.map(pattern => {
      if (pattern.rib && (pattern.rib.issues.length || pattern.rib.warnings.length)) throw new Error('Check rib fit before printing.')
      if (pattern.gusset && (pattern.gusset.error || pattern.gusset.warning)) throw new Error('Check gusset fit before printing.')
      // One millimeter of padding keeps strokes inside the print area.
      const cols = Math.max(1,Math.ceil((pattern.width+2-overlap)/dx))
      const rows = Math.max(1,Math.ceil((pattern.height+2-overlap)/dy))
      const first = count
      count += cols*rows
      if (cols*rows > 1) tiled++
      return {pattern,cols,rows,first}
    })
    function sheet(index:number) {
      const item = entries.find(e => index < e.first+e.cols*e.rows)
      if (!item || index < 0) throw new Error('Invalid sheet number.')
      const {pattern,cols,rows,first} = item
      const col = (index-first)%cols, row = Math.floor((index-first)/cols)
      const marks:{x:number,y:number}[] = []
      for (const x of [col > 0 ? 5 : 0,col+1 < cols ? w-5 : 0]) {
        if (x) marks.push({x,y:9},{x,y:h-9})
      }
      for (const y of [row > 0 ? 5 : 0,row+1 < rows ? h-5 : 0]) {
        if (y) marks.push({x:9,y},{x:w-9,y})
      }
      return {pattern,cols,rows,col,row,marks,x:col*dx-1,y:row*dy-1,index}
    }
    return {width,height,w,h,top,margin,sheet,count,tiled}
  }
  const portrait = plan(false), landscape = plan(true)
  return settings.orientation === 'Landscape' ||
    (settings.orientation === 'Automatic' && landscape.count < portrait.count) ? landscape : portrait
}
export type PrintLayout = ReturnType<typeof printLayout>
