import { useState } from 'react'
import { area } from './geometry'
import type { Display, Sculpture } from './types'

type Props = { model: Sculpture, display: Display, resize: (length: number) => void, change: (options: Display) => void }

export default function ModelControls({ model, display, resize, change }: Props) {
  const [draft, setDraft] = useState('100')
  const valid = Number(draft) >= 0.01 && Number(draft) <= 1000000
  const field = 'mt-1 block w-full rounded-md border border-slate-300 bg-white p-2 font-normal'
  return <aside className="space-y-5 overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <label className="block font-medium">Model
      <select className={field}><option>Icosahedron</option></select>
    </label>
    <label className="block font-medium">Edge length (mm)
      <input className={field} type="number" min="0.01" max="1000000" step="any" value={draft}
        aria-invalid={!valid} onChange={event => {
          const { value, valueAsNumber, validity } = event.currentTarget
          setDraft(value)
          if (value && validity.valid) resize(valueAsNumber)
        }}/>
    </label>
    {!valid && <p role="alert" className="text-red-700">Enter 0.01 to 1,000,000 mm.</p>}
    <fieldset className="space-y-3">
      <legend className="mb-2 font-semibold">Display</legend>
      {(['surfaces','edges','labels'] as const).map((key, i) =>
        <label key={key} className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-blue-700" checked={display[key]}
            onChange={() => change({ ...display, [key]: !display[key] })}/>
          {['Surfaces','Edges','Panel IDs'][i]}
        </label>)}
    </fieldset>
    <section className="space-y-2 border-t border-slate-200 pt-4 tabular-nums">
      <h2 className="font-semibold">Model summary</h2>
      {Object.entries({ Vertices: model.vertices, Edges: model.edges, Panels: model.panels, Joints: model.joints })
        .map(([name, items]) => <p key={name} className="flex justify-between">{name}<strong>{items.length}</strong></p>)}
      <p>Diameter <span className="block text-slate-600">{(2*Math.hypot(...model.vertices[0].position)).toFixed(2)} mm</span></p>
      <p>Surface area <span className="block break-all text-slate-600">{model.panels.reduce((sum,p) => sum+area(p),0).toFixed(2)} mm²</span></p>
    </section>
  </aside>
}
