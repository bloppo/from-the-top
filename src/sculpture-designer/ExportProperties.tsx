import { downloadSvg } from './svgExport'
import type { CuttingPattern, ExportSettings, MaterialProfile } from './types'
import type { PrintLayout } from './printLayout'

export default function ExportProperties({patterns,layout,settings,material,skipped,openLaser}:{
  openLaser:()=>void,
  skipped?:number,
  material?:MaterialProfile,
  patterns:CuttingPattern[],layout:PrintLayout,settings:ExportSettings
}) {
  const ribs = patterns.filter(p => p.rib)
  const supports = patterns.filter(p => p.gusset)
  const area = patterns.reduce((sum,p) => sum+p.quantity*(p.panel.area+(p.panel.fabrication?.tabArea ?? 0)),0)
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <button className="w-full rounded-md bg-blue-800 p-2 text-white" onClick={() => downloadSvg(patterns,settings)}>Download SVG</button>
    <button className="w-full rounded-md bg-blue-100 p-2 text-blue-900" onClick={openLaser}>Laser cutting · DXF</button>
    <h2 className="font-semibold">Actual size · 1:1</h2>
    {material?.enabled && <p className="rounded-md bg-blue-50 p-2">
      {material.name} · {material.thickness} mm · {material.reference} dimensions.
      {' '}{patterns.reduce((sum,p) => sum+(p.panel.fabrication?.tabs.filter(t => t?.bend).length ?? 0),0)} adjusted bends.
      Verify a test bend before cutting.
    </p>}
    <p>Required area {area.toFixed(2)} mm²</p>
    {!!ribs.length && <p>{ribs.reduce((n,p) => n+p.quantity,0)} ribs · {ribs[0].rib?.thickness} mm stock<br/>
      Rib area {ribs.reduce((n,p) => n+p.quantity*p.panel.area,0).toFixed(2)} mm²</p>}
    {!!supports.length && <p>{supports.reduce((n,p) => n+p.quantity,0)} gussets · {supports[0].gusset?.thickness} mm stock</p>}
    {!!skipped && <p>Skipped {skipped} unsupported joints.</p>}
    <p>{patterns.length} outlines · {layout.count} sheets</p>
    <p>{layout.width} × {layout.height} mm</p>
    {!!layout.tiled && <p className="rounded bg-amber-50 p-2 text-amber-900">Oversized patterns ({layout.tiled}) use tiles. Align crosses over the 10 mm overlap.</p>}
    <p>Print at 100% with browser margins set to none. Disable headers and footers. Check the calibration square before cutting.</p>
    <p>Black lines are cuts. Dashed folds are blue for mountain, orange for valley and green for flat.</p>
    <p>Unique patterns show one example per shape. Use All panels for matching edge IDs and every copy.</p>
    <p>SVG uses one continuous metric canvas. Print settings apply only to sheets.</p>
  </aside>
}
