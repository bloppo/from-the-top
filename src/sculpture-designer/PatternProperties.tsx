import { useState } from 'react'
import type { FlatPanel, PanelPattern } from './types'

import type { AssemblyGraph, FabricationPattern } from './types'
type Props = { nominal?:FabricationPattern, panel: FlatPanel, pattern: PanelPattern, select: (id:string) => void, graph:AssemblyGraph, openAssembly?:(id:string) => void }

export default function PatternProperties({panel,pattern,select,graph,openAssembly,nominal}: Props) {
  const [limit,show] = useState(30)
  const chip = 'rounded bg-blue-100 px-2 py-1 text-blue-900 hover:bg-blue-200'
  return <>
    <section>
      <h2 className="text-lg font-semibold">{panel.id} · {pattern.code}</h2>
      <p>{panel.vertices.length} sides · {panel.width.toFixed(2)} × {panel.height.toFixed(2)} mm</p>
      <p>Area {panel.area.toFixed(2)} mm²</p>
      {panel.fabrication && <>
        {nominal && <>
          <p>Original cut {nominal.cutLength.toFixed(2)} mm</p>
          <p>Area with tabs {(panel.area+nominal.tabArea).toFixed(2)} → {(panel.area+panel.fabrication.tabArea).toFixed(2)} mm²</p>
        </>}
        <p>With tabs {panel.fabrication.width.toFixed(2)} × {panel.fabrication.height.toFixed(2)} mm</p>
        <p>Cut {panel.fabrication.cutLength.toFixed(2)} mm · Fold {panel.fabrication.foldLength.toFixed(2)} mm</p>
        {panel.fabrication.tabs.map(tab => tab?.error && <p key={tab.edgeId} className="text-red-800">{tab.edgeId} · {tab.error}</p>)}
      </>}
      <p>Perimeter {panel.perimeter.toFixed(2)} mm</p>
    </section>
    <section>
      <h3 className="font-semibold">Edges and neighbors</h3>
      {panel.edges.map(e => <div key={e.id} className="my-1 flex items-center justify-between">
        <div>{e.id} · {e.length.toFixed(2)} mm
          {openAssembly && <button className="block text-xs text-blue-800 underline" onClick={() => openAssembly(e.id)}>
            {graph.byEdge.get(e.id)?.kind} · Inspect {e.id}
          </button>}
        </div>
        {e.neighbor ? <button className={chip} onClick={() => select(e.neighbor!)}>{e.neighbor}</button> : 'Boundary'}
      </div>)}
    </section>
    <section>
      <h3 className="font-semibold">Vertices (mm) and angles</h3>
      {panel.vertices.map(v => <p key={v.id}>{v.id} ({v.x.toFixed(2)}, {v.y.toFixed(2)}) · {v.angle.toFixed(2)}°</p>)}
    </section>
    <section>
      <h3 className="font-semibold">{pattern.code} · Quantity {pattern.panels.length}</h3>
      <p>{pattern.panels.reduce((sum,p) => sum+p.area+(p.fabrication?.tabArea ?? 0),0).toFixed(2)} mm² required</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {pattern.panels.slice(0,limit).map(p => <button key={p.id} className={chip}
          aria-pressed={panel === p} onClick={() => select(p.id)}>{p.id}</button>)}
        {limit < pattern.panels.length && <button onClick={() => show(limit+30)}>Show more</button>}
      </div>
    </section>
  </>
}
