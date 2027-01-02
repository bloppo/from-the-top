import { useRef, useState } from 'react'
import type { Placement } from './sheetGeometry'
import type { StockSheet } from './sheetValidation'
import type { NestingSettings, ExportSettings } from './types'
import { drawing } from './svgExport'

export default function SheetPreview({page,s,selected,select,output}:{
  page:StockSheet,s:NestingSettings,selected?:Placement,select:(p:Placement)=>void,output:ExportSettings
}) {
  const [zoom,setZoom] = useState(1)
  const drag = useRef<{x:number,y:number,left:number,top:number}|undefined>(undefined)
  return <>
    <div className="flex justify-center gap-3">
      <button aria-label="Zoom out" onClick={() => setZoom(Math.max(1,zoom/1.5))}>−</button>
      <button onClick={() => setZoom(1)}>Fit · {Math.round(zoom*100)}%</button>
      <button aria-label="Zoom in" onClick={() => setZoom(Math.min(12,zoom*1.5))}>+</button>
    </div>
    <div className="min-h-72 flex-1 touch-none overflow-auto bg-slate-200 p-2"
      onPointerDown={e => {
        const el = e.currentTarget
        drag.current = {x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop}
        const target = e.target as Element
        target.setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={e => {
        const d = drag.current
        if (d && e.buttons) {
          e.currentTarget.scrollLeft = d.left+d.x-e.clientX
          e.currentTarget.scrollTop = d.top+d.y-e.clientY
        }
      }} onPointerUp={() => {drag.current=undefined}}>
      <svg aria-label="Stock layout" width={zoom*100+'%'} height={zoom*100+'%'} viewBox={'0 0 '+s.width+' '+s.height}>
        <rect width={s.width} height={s.height} fill="white"/>
        <rect x={s.margin} y={s.margin} width={s.width-2*s.margin} height={s.height-2*s.margin} stroke="#94a3b8" strokeDasharray="4 3" fill="none"/>
        {page.items.map(p => <g key={p.cut.panel.id} role="button" tabIndex={0} aria-label={'Inspect '+p.cut.panel.id}
          className="cursor-pointer" transform={p.transform} onClick={() => select(p)}
          onKeyDown={e => {if (e.key==='Enter'||e.key===' ') select(p)}}>
          <path fill={selected===p ? '#93c5fd' : '#e0f2fe'} fillRule="evenodd" stroke="#2563eb" strokeWidth=".5"
            d={[p.cut.outline,...(p.cut.holes ?? [])].map(path => 'M'+path.map(q => q.x+','+q.y).join('L')+'Z').join('')}/>
          <g pointerEvents="none" dangerouslySetInnerHTML={{__html:drawing(p.cut,output)}}/>
        </g>)}
      </svg>
    </div>
  </>
}
