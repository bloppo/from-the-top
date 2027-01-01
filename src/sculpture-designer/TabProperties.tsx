import CompensationProperties from './CompensationProperties'
import { DimensionFields } from './TabControls'
import { tabOwner } from './tabAssignment'
import type { AssemblyGraph, FlatPanel, TabAssignment, TabSession } from './types'

type Props = {panel:FlatPanel, graph:AssemblyGraph, session:TabSession, change:(s:TabSession) => void,
  active:string, pick:(id:string) => void, select:(id:string) => void}

export default function TabProperties({panel,graph,session,change,active,pick,select}:Props) {
  const eligible = panel.edges.filter(e => graph.byEdge.get(e.id)?.instruction)
  const edge = eligible.find(e => e.id === active) ?? eligible[0]
  if (!edge) return <p>No shared edges on this panel.</p>
  const connection = graph.byEdge.get(edge.id)!
  const owner = tabOwner(connection,session)
  const tab = panel.fabrication?.tabs.find(t => t?.edgeId === edge.id)
  const override = session.overrides[edge.id] ?? {}
  const update = (value:TabAssignment) => change({...session,overrides:{...session.overrides,[edge.id]:value}})
  const field = 'mt-1 w-full rounded border border-slate-300 p-1.5'
  return <fieldset className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs">
    <legend className="text-sm font-semibold">Edit joining tab</legend>
    <label className="block">Shared edge
      <select className={field} value={edge.id} onChange={e => pick(e.target.value)}>
        {eligible.map(e => <option key={e.id}>{e.id}</option>)}
      </select>
    </label>
    <label className="block">Tab owner
      <select className={field} value={override.owner === null ? 'none' : override.owner ?? 'auto'}
        onChange={e => update({owner:e.target.value === 'auto' ? undefined : e.target.value === 'none' ? null : e.target.value})}>
        <option value="auto">Automatic ({connection.edge.panels[0].id})</option>
        {connection.edge.panels.map(p => <option key={p.id}>{p.id}</option>)}
        <option value="none">Remove tab</option>
      </select>
    </label>
    {owner && owner !== panel.id && <button className="text-blue-800 underline" onClick={() => select(owner)}>View tab on {owner}</button>}
    {owner && <label className="block"><input type="checkbox" checked={!!override.dimensions}
      onChange={e => update({dimensions:e.target.checked ? {...session.settings} : undefined})}/> Custom dimensions</label>}
    {owner && override.dimensions && <DimensionFields value={override.dimensions} change={dimensions => update({dimensions})}/>}
    {session.material?.enabled && tab && <CompensationProperties tab={tab}/>}
  </fieldset>
}
