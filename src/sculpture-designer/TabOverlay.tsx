import type { FlatPanel, Point2D, TabSettings } from './types'

type Props = {compensated:boolean, panel:FlatPanel, settings:TabSettings, active:string, pick:(id:string) => void, project:(v:Point2D) => Point2D}

export default function TabOverlay({panel,settings,active,pick,project,compensated}:Props) {
  const fabrication = panel.fabrication
  if (!fabrication) return null
  const coords = (points:Point2D[]) => points.map(project).map(p => p.x+','+p.y).join(' ')
  return <>
    {fabrication.tabs.map((tab,i) => {
      if (!tab) return null
      const edge = panel.edges[i]
      const [start,end] = [edge.start,edge.end].map(project)
      const points = tab.geometry?.points
      const [a,b,c,d] = points?.map(project) ?? []
      const [startFold,endFold] = tab.geometry?.fold?.map(project) ?? [a,d]
      const depth = tab.bend ? Number(tab.bend.depth.toFixed(3)) : tab.dimensions.depth
      return <g key={tab.edgeId} className="cursor-pointer" onPointerDown={e => e.stopPropagation()} onClick={() => pick(tab.edgeId)}>
        <title>{tab.edgeId+' · '+(tab.error ?? depth+' mm')}</title>
        {tab.error || !points ?
          <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#dc2626" strokeWidth="6"/> :
          <>
            <polygon points={coords(points)} fill={active === tab.edgeId ? '#4ade80' : '#bbf7d0'}/>
            {settings.foldLines && <line x1={startFold.x} y1={startFold.y} x2={endFold.x} y2={endFold.y} stroke={tab.bend ? '#2563eb' : '#166534'} strokeDasharray="6 4" strokeWidth="2"/>}
            {settings.dimensions && <text x={(a.x+b.x+c.x+d.x)/4} y={(a.y+b.y+c.y+d.y)/4+4}
              transform={`rotate(${Math.atan2(d.y-a.y,d.x-a.x)*180/Math.PI+(d.x<a.x ? 180 : 0)} ${(a.x+b.x+c.x+d.x)/4} ${(a.y+b.y+c.y+d.y)/4})`}
              fontSize="12" fill="#14532d">{depth} mm</text>}
          </>}
      </g>
    })}
    <polygon points={coords(fabrication.outline)} fill="none" stroke={compensated ? '#111' : '#1e40af'} strokeWidth="2" pointerEvents="none"/>
  </>
}
