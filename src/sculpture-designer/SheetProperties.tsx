import type { Placement } from './sheetGeometry'
import type { SheetLayout } from './sheetValidation'
import type { CuttingPattern, ExportSettings } from './types'
import { sheetSvg } from './sheetExport'
import { saveSvg } from './svgExport'

export default function SheetProperties({layout,patterns,index,output,selected,print,openLaser}:{
  openLaser:()=>void,
  layout:SheetLayout,patterns:CuttingPattern[],index:number,output:ExportSettings,selected?:Placement,print:()=>void
}) {
  const {sheets,unplaced} = layout
  const page = sheets[index]
  const total = patterns.reduce((n,p) => n+p.width*p.height,0)
  const used = sheets.reduce((n,p) => n+p.used,0)
  const count = sheets.reduce((n,p) => n+p.items.length,0)
  const button = 'w-full rounded-md bg-blue-800 p-2 text-white'
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-semibold">{sheets.length} {sheets.length===1 ? 'sheet' : 'sheets'} · {count} {count===1 ? 'part' : 'parts'}</h2>
    {total>0 && <div className="space-y-1 rounded-lg bg-blue-50 p-3">
      <p>Utilization {(100*used/total).toFixed(1)}%</p>
      <p>Waste {(100*(total-used)/total).toFixed(1)}% · {(total-used).toFixed(1)} mm²</p>
      <p>{page.stock} · {page.items.length} parts on this sheet</p>
      <p>Sheet utilization {(100*page.used*sheets.length/total).toFixed(1)}%</p>
    </div>}
    {selected && <div>
      <h3 className="font-semibold">{selected.cut.panel.id} · {selected.cut.code}</h3>
      <p>Position {selected.x.toFixed(2)}, {selected.y.toFixed(2)} mm</p>
      <p>{selected.width.toFixed(2)} × {selected.height.toFixed(2)} mm · {selected.angle}°</p>
      <p>Area {selected.area.toFixed(2)} mm²</p>
    </div>}
    {unplaced.length ? <p role="alert" className="rounded bg-amber-50 p-2 text-amber-900">
      {unplaced.length} parts do not fit. Increase stock size or adjust margins or grain before export. {unplaced.join(', ')}
    </p> : <>
      <button className={button} onClick={() => saveSvg(sheetSvg([patterns[index]],output),'sheet-'+(index+1))}>Download sheet SVG</button>
      <button className={button} onClick={() => saveSvg(sheetSvg(patterns,output),'sculpture-sheets')}>All sheets SVG</button>
      <button className="w-full rounded-md bg-blue-100 p-2 text-blue-900" onClick={openLaser}>Laser cutting · DXF</button>
      <button className={button} onClick={print}>Print preview · {output.paper}</button>
      <p>All sheets SVG stacks sheets vertically at 1:1. Adjust labels, folds and paper in Export &amp; Print.</p>
      <p>Print at 100% with no browser margins or headers. Align tile crosses over the 10 mm overlap.</p>
    </>}
  </aside>
}
