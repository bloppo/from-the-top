import CompensationProperties from './CompensationProperties'
import type { JoiningTab, Gusset, Rib } from './types'
import { edgeLength } from './geometry'
import type { AssemblyConnection, AssemblyReport, Panel } from './types'

type Props = { ribs?:Rib[], gussets?:Gusset[], tab?:JoiningTab, owner?:string, connection?:AssemblyConnection, panel?:Panel, report:AssemblyReport, select:(id:string) => void, openFlat:() => void }

export default function AssemblyProperties({connection,panel,report,select,openFlat,owner,tab,gussets,ribs}:Props) {
  const fold = connection?.instruction
  const chip = 'rounded-md bg-blue-100 px-2 py-1 text-blue-900 hover:bg-blue-200'
  return <aside className="space-y-4 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <section className="space-y-1 rounded-lg bg-blue-50 p-3">
      <h2 className="font-semibold">Assembly report</h2>
      <p>{report.connectionCount} connections · {report.groupCount} {report.groupCount === 1 ? 'group' : 'groups'}</p>
      {report.groupCount > 1 && <p className="text-amber-900">Disconnected groups detected.</p>}
      {!!report.boundaryCount && <p className="text-amber-900">{report.boundaryCount} open edges. Fold direction depends on mesh winding.</p>}
      {!!report.missingCount && <p className="text-red-800">{report.missingCount} missing or invalid joints.</p>}
    </section>
    {!connection && !panel && <p>Select an edge or panel in the model or search the edge list.</p>}
    {!!ribs?.length && <section><h3 className="font-semibold">Ribs crossing selected panels</h3>
      {ribs.map(r => <p key={r.id}>{r.id} · {'XYZ'[r.axis]} = {r.station.toFixed(2)} mm</p>)}
    </section>}
    {panel && <>
      <h2 className="font-semibold">Panel {panel.id}</h2>
      <div className="flex flex-wrap gap-2">{panel.boundary.map(({edge}) =>
        <button key={edge.id} className={chip} onClick={() => select(edge.id)}>{edge.id}</button>)}</div>
    </>}
    {connection && <>
      <h2 className="text-lg font-semibold">{connection.edge.id} · {connection.group.id}</h2>
      <p>{connection.edge.start.id} ↔ {connection.edge.end.id} · {edgeLength(connection.edge).toFixed(2)} mm</p>
      {connection.edge.panels.map(p => {
        const reversed = p.boundary.find(e => e.edge === connection.edge)?.reversed
        const {start,end} = connection.edge
        return <button className={chip+' block'} key={p.id} onClick={() => select(p.id)}>
          {p.id} · {reversed ? end.id : start.id} → {reversed ? start.id : end.id}
        </button>
      })}
      {owner && <p>Tab owner · {owner}</p>}
      {gussets && <section>
        <h3 className="font-semibold">Gussets · {gussets.length}</h3>
        {gussets.map(g => <p key={g.id}>{g.id} · {g.station.toFixed(2)} mm {g.error ?? g.warning}</p>)}
      </section>}
      {tab && <CompensationProperties tab={tab}/>}
      {fold ? <section className="space-y-2">
        <h3 className="font-semibold">{fold.direction} · {fold.foldDegrees.toFixed(2)}° from flat</h3>
        <p>Interior angle {fold.interiorDegrees.toFixed(2)}°</p>
        <p>Align matching vertex IDs on both panels. {fold.direction === 'Flat' ? 'Keep the panels coplanar.' :
          'Fold '+Math.abs(fold.foldDegrees).toFixed(2)+'° in the '+fold.direction.toLowerCase()+' direction.'}</p>
      </section> : <p>{connection.kind === 'Boundary' ? 'Open boundary · no adjoining panel.' : 'Missing joint · check the source model.'}</p>}
    </>}
    {(panel || connection) && <button className={chip} onClick={openFlat}>View flat panel</button>}
  </aside>
}
