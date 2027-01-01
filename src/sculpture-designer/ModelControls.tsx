import { useState } from 'react'
import { area, diameter, volume } from './geometry'
import { solidNames, type Display, type Sculpture, type SolidName } from './types'

type Props = {
  model: Sculpture, name: SolidName, length: number, selected: string, display: Display
  choose: (name: SolidName) => void, resize: (length: number) => void, change: (options: Display) => void
}

export default function ModelControls({ model, name, length, selected, display, choose, resize, change }: Props) {
  const [draft, setDraft] = useState<{ label: string, value: string } | null>(null)
  const ratio = diameter(model) / length
  const field = 'mt-1 block w-full rounded-md border border-slate-300 bg-white p-2 font-normal'
  function dimension(label: string, factor: number) {
    const value = draft?.label === label ? draft.value : Number((length * factor).toPrecision(10))
    const invalid = Number(value) < 0.01 * factor * (1 - 1e-9) || Number(value) > 1e6 * factor * (1 + 1e-9)
    return <div>
      <label className="block font-medium">{label} (mm)
        <input className={field} type="number" step="any" value={value} aria-invalid={invalid}
          onBlur={() => { if (!invalid) setDraft(null) }}
          onChange={event => {
            const { value, valueAsNumber } = event.currentTarget
            setDraft({label, value})
            const next = valueAsNumber / factor
            if (next >= 0.01 * (1 - 1e-9) && next <= 1e6 * (1 + 1e-9)) resize(Math.min(1e6, Math.max(0.01,next)))
          }}/>
      </label>
      {invalid && <p role="alert" className="text-red-700">Use an edge length of 0.01 to 1,000,000 mm.</p>}
    </div>
  }
  return <aside className="space-y-5 overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <label className="block font-medium">Model
      <select className={field} value={name} onChange={e => {
        setDraft(null)
        choose(e.target.value as SolidName)
      }}>
        {solidNames.map(item => <option key={item}>{item}</option>)}
      </select>
    </label>
    {dimension('Edge length', 1)}
    {dimension('Overall diameter', ratio)}
    <fieldset className="space-y-3">
      <legend className="mb-2 font-semibold">Display</legend>
      {(['surfaces','edges','labels'] as const).map((key, i) =>
        <label key={key} className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-blue-700" checked={display[key]}
            onChange={() => change({ ...display, [key]: !display[key] })}/>
          {['Surfaces','Edges','Panel IDs'][i]}
        </label>)}
      <label className="flex items-center gap-2 has-disabled:text-slate-400">
        <input className="size-4 accent-blue-700" type="checkbox" disabled={!selected.startsWith('P')}
          checked={display.isolated} onChange={() => change({...display, isolated: !display.isolated})}/>
        Isolate selected
      </label>
      <label className="block">Exploded view · {display.separation}%
        <input className="w-full accent-blue-700" type="range" min="0" max="100" disabled={display.isolated}
          value={display.separation} onChange={e => change({...display, separation: e.target.valueAsNumber})}/>
      </label>
    </fieldset>
    <section className="space-y-2 border-t border-slate-200 pt-4 tabular-nums">
      <h2 className="font-semibold">Model summary</h2>
      {Object.entries({ Vertices: model.vertices, Edges: model.edges, Panels: model.panels, Joints: model.joints })
        .map(([name, items]) => <p key={name} className="flex justify-between">{name}<strong>{items.length}</strong></p>)}
      <p>Volume <span className="block break-all text-slate-600">{volume(model).toFixed(2)} mm³</span></p>
      <p>Surface area <span className="block break-all text-slate-600">{model.panels.reduce((sum,p) => sum+area(p),0).toFixed(2)} mm²</span></p>
    </section>
  </aside>
}
