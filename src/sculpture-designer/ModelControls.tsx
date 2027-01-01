import { useState } from 'react'
import { bounds, diameter, edgeLength, surfaceArea, volume } from './geometry'
import MeshValidationReport from './MeshValidationReport'
import { initialSettings } from './tessellation'
import type { TessellationSettings } from './types'
import { solidNames, type Display, type Sculpture, type SolidName } from './types'

type Props = {
  children?: React.ReactNode
  filename?: string
  setInvalid: (invalid: boolean) => void
  settings: TessellationSettings, configure: (settings: TessellationSettings) => void
  model: Sculpture, name: SolidName, length: number, selected: string, display: Display
  choose: (name: SolidName) => void, resize: (length: number) => void, change: (options: Display) => void
}

export default function ModelControls({ model, name, length, selected, display, choose, resize, change, settings, configure, setInvalid, filename, children }: Props) {
  const lengths = model.edges.map(edgeLength)
  const divided = settings.frequency > 1
  const baseCount = divided ? new Set(model.panels.map(p => p.basePanelId)).size : model.panels.length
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
            const valid = next >= 0.01 * (1 - 1e-9) && next <= 1e6 * (1 + 1e-9)
            setInvalid(!valid)
            if (valid) resize(Math.min(1e6, Math.max(0.01,next)))
          }}/>
      </label>
      {invalid && <p role="alert" className="text-red-700">Use a size of 0.01 to 1,000,000 mm.</p>}
    </div>
  }
  return <aside className="space-y-5 overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-sm">
    {model.report ? <>
      <h2 className="break-all font-semibold">{filename}</h2>
      {dimension('Longest dimension',1)}
      <p>XYZ (mm)<br/>{bounds(model.vertices.map(v => v.position)).size.map(n => n.toFixed(2)).join(' × ')}</p>
      {children}
      <MeshValidationReport report={model.report}/>
    </> : <>
    <label className="block font-medium">Model
      <select className={field} value={name} onChange={e => {
        setDraft(null)
        setInvalid(false)
        choose(e.target.value as SolidName)
      }}>
        {solidNames.map(item => <option key={item}>{item}</option>)}
      </select>
    </label>
    {dimension(divided ? 'Base edge length' : 'Edge length', 1)}
    {dimension('Overall diameter', ratio)}
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold">Tessellation</legend>
      <label className="flex justify-between" htmlFor="frequency">Frequency <strong>{settings.frequency}</strong></label>
      <input id="frequency" className="w-full accent-blue-700" type="range" min="1" max="4"
        value={settings.frequency} onChange={e => configure({ ...settings, frequency: e.target.valueAsNumber })}/>
      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-1">Projection</legend>
        {(['Flat','Spherical'] as const).map(projection => <label key={projection}>
          <input type="radio" name="projection" className="accent-blue-700" checked={settings.projection === projection}
            onChange={() => configure({...settings, projection})}/> {projection}
        </label>)}
      </fieldset>
      <p className="text-xs text-slate-600">{divided ? baseCount + ' base panels → ' + model.panels.length + ' triangles' : 'Frequency 1 keeps the original panels.'}</p>
      <button className="w-full rounded-md bg-blue-100 px-2 py-2 text-blue-900 hover:bg-blue-200"
        onClick={() => configure(initialSettings)}>Reset tessellation</button>
    </fieldset>
    </>}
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
      <p>Volume <span className="block break-all text-slate-600">{model.report && !model.report.volumeAvailable ? 'Unavailable' : volume(model).toFixed(2) + ' mm³'}</span></p>
      <p>Surface area <span className="block break-all text-slate-600">{surfaceArea(model).toFixed(2)} mm²</span></p>
      <p>Shortest edge <span className="block text-slate-600">{Math.min(...lengths).toFixed(2)} mm</span></p>
      <p>Longest edge <span className="block text-slate-600">{Math.max(...lengths).toFixed(2)} mm</span></p>
    </section>
  </aside>
}
