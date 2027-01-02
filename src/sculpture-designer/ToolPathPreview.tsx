import { useRef, useState } from 'react'
import { layers } from './dxfLayers'
import type { Drawing } from './toolPaths'

export default function ToolPathPreview({doc,index,count,go}:{
  doc:Drawing,index:number,count:number,go:(i:number)=>void
}) {
  const [zoom,setZoom] = useState(1)
  const drag = useRef({x:0,y:0})
  const pad = Math.max(doc.width,doc.height)*.025
  return <section className="flex min-h-80 min-w-0 flex-col gap-2 rounded-xl bg-slate-100 p-3">
    <div className="flex flex-wrap items-center justify-center gap-3">
      <button disabled={!index} onClick={() => go(index-1)}>Previous</button>
      <input className="w-20 rounded border bg-white p-1" aria-label="Drawing number" type="number" min={1} max={count}
        value={index+1} onChange={e => go(Math.max(0,Math.min(count-1,Math.floor(Number(e.target.value))-1)))}/>
      of {count}
      <button disabled={index+1===count} onClick={() => go(index+1)}>Next</button>
      <button aria-label="Zoom out" onClick={() => setZoom(Math.max(1,zoom/1.5))}>−</button>
      <button onClick={() => setZoom(1)}>Fit · {Math.round(zoom*100)}%</button>
      <button aria-label="Zoom in" onClick={() => setZoom(Math.min(20,zoom*1.5))}>+</button>
    </div>
    <div className="min-h-60 flex-1 cursor-grab touch-none overflow-auto rounded bg-white active:cursor-grabbing"
      onPointerDown={e => {
        const node = e.currentTarget
        node.setPointerCapture(e.pointerId)
        drag.current = {x:e.clientX+node.scrollLeft,y:e.clientY+node.scrollTop}
      }} onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.scrollLeft = drag.current.x-e.clientX
          e.currentTarget.scrollTop = drag.current.y-e.clientY
        }
      }}>
      <svg aria-label="DXF toolpaths" viewBox={[-pad,-pad,doc.width+2*pad,doc.height+2*pad].join(' ')}
        width={zoom*100+'%'} height={zoom*100+'%'}>
        {doc.paths.map(({layer,points,closed,label},i) => label ?
          <text key={i} transform={'translate('+points[0].x+' '+points[0].y+') rotate('+label.angle+')'}
            fontSize={label.size} dominantBaseline="central" textAnchor="middle">{label.text}</text> :
          <path key={i} d={'M'+points.map(p => p.x+','+p.y).join('L')+(closed ? 'Z' : '')}
            stroke={layers[layer].color} fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke">
            <title>{layers[layer].label}</title>
          </path>)}
      </svg>
    </div>
  </section>
}
