import { X } from 'lucide-react'
import { adjacent } from './topology'
import { area, edgeLength, interiorAngles } from './geometry'
import type { Sculpture } from './types'

type Props = { model: Sculpture, selected: string, select: (id: string) => void, openFlat?: () => void, openAssembly?: () => void }

export default function PropertiesInspector({ model, selected, select, openFlat, openAssembly }: Props) {
  const panel = model.panels.find(p => p.id === selected)
  const joint = model.joints.find(j => j.edge.id === selected)
  const edge = model.edges.find(e => e.id === selected)
  const vertices = panel?.vertices ?? (edge ? [edge.start, edge.end] : [])
  const neighbors = panel ? adjacent(panel) : edge?.panels
  const chip = 'rounded-md bg-blue-100 px-2 py-1 font-semibold text-blue-900 hover:bg-blue-200'
  return <aside aria-label="Properties" className="space-y-4 overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-sm tabular-nums">
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-semibold">{panel ? 'Panel ' + selected : edge ? 'Edge ' + selected : 'Properties'}</h2>
      {selected && <button aria-label="Clear selection" onClick={() => select('')}><X size={18}/></button>}
    </div>
    {!selected && <p className="text-slate-600">Select a panel or an edge to inspect its measurements.</p>}
    {panel && <p>{({3:'Triangle',4:'Square',5:'Pentagon'} as Record<number,string>)[panel.vertices.length]} · {panel.vertices.length} edges</p>}
    {panel && openFlat && <button className={chip} onClick={openFlat}>View flat panel</button>}
    {selected && openAssembly && <button className={chip} onClick={openAssembly}>Inspect assembly</button>}
    {panel?.basePanelId && <p>Original panel <strong>{panel.basePanelId}</strong></p>}
    <label className="block">Inspect
      <select className="mt-1 w-full rounded-md border border-slate-300 p-2" value={selected}
        onChange={e => select(e.target.value)}>
        <option value="">Choose a panel or edge</option>
        {[...model.panels,...model.edges].map(item => <option key={item.id}>{item.id}</option>)}
      </select>
    </label>
    {selected && <section className="overflow-x-auto">
      <h3 className="mb-2 font-semibold">Vertices (mm)</h3>
      <table className="w-full text-right text-xs">
        <thead><tr>{['ID','X','Y','Z'].map(key => <th key={key}>{key}</th>)}</tr></thead>
        <tbody>{vertices.map(v => <tr key={v.id}>
          <th className="py-1">{v.id}</th>
          {v.position.map((x,i) => <td className="pl-1" key={i}>{x.toFixed(2)}</td>)}
        </tr>)}</tbody>
      </table>
    </section>}
    {panel && <>
      <section className="space-y-1">
        <h3 className="font-semibold">Edges</h3>
        {panel.boundary.map(({ edge }) => <div className="flex items-center justify-between" key={edge.id}>
          <button className={chip} onClick={() => select(edge.id)}>{edge.id}</button>
          {edgeLength(edge).toFixed(2)} mm
        </div>)}
      </section>
      <p>Interior angles<br/>{interiorAngles(panel).map(a => a.toFixed(2)+'°').join(' · ')}</p>
      <p>Panel area<br/>{area(panel).toFixed(2)} mm²</p>
    </>}
    {edge && !joint && <p>Boundary edge · {edgeLength(edge).toFixed(2)} mm<br/>No adjoining fold</p>}
    {joint && <>
      <p>Length {edgeLength(joint.edge).toFixed(2)} mm</p>
      <p>Interior dihedral {joint.intendedAngle.toFixed(2)}°</p>
      <p>Fold from flat {(180-joint.intendedAngle).toFixed(2)}°</p>
      <p>Fold direction · {joint.fold}</p>
    </>}
    {neighbors && <section>
      <h3 className="mb-2 font-semibold">Adjacent panels</h3>
      <div className="flex gap-2">{neighbors.map(p =>
        <button className={chip} key={p.id} onClick={() => select(p.id)}>{p.id}</button>)}</div>
    </section>}
  </aside>
}
