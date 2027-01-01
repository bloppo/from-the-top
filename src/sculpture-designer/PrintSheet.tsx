import { drawing } from './svgExport'
import type { PrintLayout } from './printLayout'
import type { ExportSettings } from './types'

export default function PrintSheet({layout,settings,index}:{layout:PrintLayout,settings:ExportSettings,index:number}) {
  const {width,height,margin,top,w,h} = layout
  const {pattern:p,marks,x,y,col,row,cols,rows} = layout.sheet(index)
  const font = Math.min(3,(w-(settings.calibration ? 30 : 0))/17)
  return <svg xmlns="http://www.w3.org/2000/svg" className="sculpture-sheet" width={width+'mm'} height={height+'mm'}
    viewBox={`0 0 ${width} ${height}`} aria-label={'Sheet '+(index+1)} fontFamily="sans-serif" fontSize={font}>
    <rect width="100%" height="100%" fill="white"/>
    <text x={margin} y={margin+3}>{p.code} × {p.quantity} {settings.panelIds && p.panel.id}</text>
    {p.rib && settings.calibration && <text x={margin} y={margin+12}>
      {p.rib.thickness} mm stock · {p.rib.slots.length} slots
    </text>}
    {p.gusset && settings.calibration && <text x={margin} y={margin+12}>
      {p.gusset.edge.id} · {p.gusset.geometry.angle.toFixed(2)}° · {p.gusset.thickness} mm
    </text>}
    <text x={margin} y={margin+7}>{index+1}/{layout.count} · Tile {row+1}/{rows}, {col+1}/{cols}</text>
    {settings.calibration && <g transform={`translate(${width-margin-26} ${margin+1})`}>
      <rect width="25" height="25" stroke="black" strokeWidth=".2" fill="none"/>
      <text x="12.5" y="13" textAnchor="middle" fontSize="3">25 mm</text>
    </g>}
    <svg x={margin} y={top} width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} overflow="hidden">
      <g dangerouslySetInnerHTML={{__html:drawing(p,settings)}}/>
    </svg>
    <g transform={`translate(${margin} ${top})`} stroke="#555" strokeWidth=".2">
      {marks.map((m,i) => <path key={i} d={`M${m.x-2} ${m.y}h4m-2 -2v4`}/>)}
    </g>
  </svg>
}
