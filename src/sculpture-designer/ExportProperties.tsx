import { downloadSvg } from './svgExport'
import type { CuttingPattern, ExportSettings } from './types'
import type { PrintLayout } from './printLayout'

export default function ExportProperties({patterns,layout,settings}:{
  patterns:CuttingPattern[],layout:PrintLayout,settings:ExportSettings
}) {
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <button className="w-full rounded-md bg-blue-800 p-2 text-white" onClick={() => downloadSvg(patterns,settings)}>Download SVG</button>
    <h2 className="font-semibold">Actual size · 1:1</h2>
    <p>{patterns.length} outlines · {layout.count} sheets</p>
    <p>{layout.width} × {layout.height} mm</p>
    {!!layout.tiled && <p className="rounded bg-amber-50 p-2 text-amber-900">Oversized patterns ({layout.tiled}) use tiles. Align crosses over the 10 mm overlap.</p>}
    <p>Print at 100% with browser margins set to none. Disable headers and footers. Check the calibration square before cutting.</p>
    <p>Black lines are cuts. Dashed folds are blue for mountain, orange for valley and green for flat.</p>
    <p>Unique patterns show one example per shape. Use All panels for matching edge IDs and every copy.</p>
    <p>SVG uses one continuous metric canvas. Print settings apply only to sheets.</p>
  </aside>
}
