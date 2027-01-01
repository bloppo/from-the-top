import { useEffect, useId, useRef, useState } from 'react'
import type { DevelopmentSettings, FlatPanel } from './types'

import CompensationOverlay from './CompensationOverlay'
import type { FabricationPattern, MaterialProfile } from './types'
import TabOverlay from './TabOverlay'
import type { AssemblyGraph, TabSettings, Point2D } from './types'
type Props = {material:MaterialProfile, nominal?:FabricationPattern, tabs:TabSettings, active:string, pick:(id:string) => void, panel:FlatPanel, settings:DevelopmentSettings, selected:string, select:(id:string) => void, graph:AssemblyGraph}

export default function FlatPanelViewer({panel,settings,selected,select,graph,tabs,active,pick,material,nominal}: Props) {
  const grid = useId()
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{x:number,y:number} | null>(null)
  const [offset,pan] = useState({x:0,y:0})
  const [zoom,setZoom] = useState(1)
  function magnify(factor:number) {
    setZoom(previous => Math.min(20,Math.max(0.2,previous*factor)))
  }
  useEffect(() => {
    const node = svg.current!
    function wheel(event:WheelEvent) {
      event.preventDefault()
      magnify(event.deltaY < 0 ? 1.2 : 1/1.2)
    }
    node.addEventListener('wheel',wheel,{passive:false})
    return () => node.removeEventListener('wheel',wheel)
  },[])
  const f = panel.fabrication
  const original = nominal && material.showOriginal ? nominal : undefined
  const adjusted = !nominal || material.showCompensated
  const minX = Math.min(f?.minX ?? 0,original?.minX ?? 0)
  const minY = Math.min(f?.minY ?? 0,original?.minY ?? 0)
  const box = {
    width:Math.max(f ? f.minX+f.width : panel.width,original ? original.minX+original.width : 0)-minX,
    height:Math.max(f ? f.minY+f.height : panel.height,original ? original.minY+original.height : 0)-minY
  }
  const unit = Math.min(400/box.width,310/box.height)*zoom
  const spacing = 10**Math.floor(Math.log10(80/unit))
  const step = spacing*unit < 18 ? spacing*5 : spacing
  const project = (v:Point2D) => ({
    x:(v.x-minX-box.width/2)*unit,y:(box.height/2+minY-v.y)*unit
  })
  const points = panel.vertices.map(project)
  const center = points.reduce((c,p) => ({x:c.x+p.x/points.length,y:c.y+p.y/points.length}),{x:0,y:0})
  return <section className="flex min-h-80 min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
    <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white p-3">
      <strong className="mr-auto">Panel {panel.id}</strong>
      {settings.grid && <small>Grid {Number(step.toPrecision(3))} mm</small>}
      <button aria-label="Zoom out" onClick={() => magnify(1/1.2)}>−</button>
      {Math.round(zoom*100)}%
      <button aria-label="Zoom in" onClick={() => magnify(1.2)}>+</button>
      <button className="rounded bg-blue-100 px-3 py-1 text-blue-900" onClick={() => {setZoom(1);pan({x:0,y:0})}}>Fit</button>
    </div>
    <svg ref={svg} aria-label={'Flat outline '+panel.id} viewBox="-320 -260 640 520"
      className="min-h-0 w-full flex-1 cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {x:e.clientX,y:e.clientY}
      }} onLostPointerCapture={() => {drag.current = null}}
      onPointerMove={e => {
        if (!drag.current) return
        const scale = e.currentTarget.getScreenCTM()?.a ?? 1
        const dx = (e.clientX-drag.current.x)/scale, dy = (e.clientY-drag.current.y)/scale
        drag.current = {x:e.clientX,y:e.clientY}
        pan(p => ({x:p.x+dx,y:p.y+dy}))
      }}>
      {settings.grid && <>
        <defs><pattern id={grid} patternUnits="userSpaceOnUse" x={offset.x} y={offset.y} width={unit*step} height={unit*step}>
          <path d={`M0 ${unit*step}V0H${unit*step}`} stroke="#cbd5e1" fill="none"/>
        </pattern></defs>
        <rect x="-100%" y="-100%" width="200%" height="200%" fill={'url(#'+grid+')'}/>
      </>}
      <g transform={`translate(${offset.x} ${offset.y})`} textAnchor="middle" fontSize="14" fill="#172554">
        <polygon points={points.map(p => p.x+','+p.y).join(' ')} fill="#bfdbfe" stroke={f ? 'none' : '#1e40af'} strokeWidth="2"/>
        {f && adjusted && <TabOverlay compensated={!!nominal} settings={tabs} {...{panel,active,pick,project}}/>}
        {original && <CompensationOverlay outline={original.outline} project={project}/>}
        {settings.labels && <text x={center.x} y={center.y+5} fontWeight="bold">{panel.id}</text>}
        {panel.edges.map((edge,i) => {
          const a = points[i], b = points[(i+1)%points.length]
          const dx = b.x-a.x, dy = b.y-a.y, length = Math.hypot(dx,dy)
          const flip = dx < 0 ? -1 : 1
          const angle = Math.atan2(dy,dx)*180/Math.PI
          const tab = f?.tabs[i]
          const depth = tab?.geometry && !tab.error ? (tab.bend?.depth ?? tab.dimensions.depth)*unit : 0
          const vertex = edge.start
          const connection = graph.byEdge.get(edge.id)!
          return <g key={edge.id}>
            {selected === edge.id && !f && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#ea580c" strokeWidth="4"/>}
            <g transform={`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2}) rotate(${angle}) translate(0 ${depth})`}>
              {settings.dimensions && <path stroke="#64748b" fill="none"
                d={`M${-length/2} 7v20m0 -6h${length}m0 -14v20`}/>}
              <g transform={`scale(${flip})`}>
                <text y={flip*36+4}>{settings.labels && edge.id+' '}{settings.dimensions && edge.length.toFixed(2)+' mm'}</text>
                {settings.folds && <text y={flip*76+4}>{connection.kind}
                  {connection.instruction && ' '+connection.instruction.foldDegrees.toFixed(2)+'°'}</text>}
                {settings.neighbors && <text y={flip*56+4} className="cursor-pointer fill-blue-800 underline"
                  onPointerDown={e => e.stopPropagation()} onClick={() => edge.neighbor && select(edge.neighbor)}>
                  {edge.neighbor ?? 'Boundary'}
                </text>}
              </g>
            </g>
            <circle cx={a.x} cy={a.y} r="4" fill="#1e40af"/>
            {settings.labels && <text x={a.x} y={a.y+(a.y < center.y ? -12 : 22)}>{vertex.id}</text>}
            {settings.angles && <text x={a.x*.72+center.x*.28} y={a.y*.72+center.y*.28+4}>{vertex.angle.toFixed(1)}°</text>}
          </g>
        })}
      </g>
    </svg>
  </section>
}
