import { useMemo, useState } from 'react'
import { PageHeading } from './PageShell'
import { solid } from './sculpture-designer/solids'
import { blank, restore, serialize } from './sculpture-designer/persistence'
import type { Configuration, ImportedConfiguration } from './sculpture-designer/types'
import { importedSculpture } from './sculpture-designer/meshNormalization'
import { scale } from './sculpture-designer/geometry'
import SculptureToolbar from './sculpture-designer/SculptureToolbar'
import SculptureViewport from './sculpture-designer/SculptureViewport'
import ModelControls from './sculpture-designer/ModelControls'
import PropertiesInspector from './sculpture-designer/PropertiesInspector'

export default function Page10() {
  const [length, resize] = useState(blank.edgeLength)
  const [name, setName] = useState(blank.modelType)
  const [selected, setSelected] = useState('')
  const [display, setDisplay] = useState(() => restore(blank).display)
  const [settings, setSettings] = useState(() => restore(blank).settings)
  const [invalid, setInvalid] = useState(false)
  const [generation, reset] = useState(0)
  const [imported, setImported] = useState<ImportedConfiguration>()
  function load(configuration: Configuration) {
    const restored = restore(configuration)
    setImported(restored.imported)
    setName(restored.name)
    resize(restored.length)
    setSettings(restored.settings)
    setDisplay(restored.display)
    setSelected('')
    setInvalid(false)
    reset(value => value + 1)
  }
  const model = useMemo(() => imported ? importedSculpture(imported.mesh) : solid(name, length, settings),
    [imported, name, length, settings])
  const config = serialize(name, length, settings, display)
  function changeSize(value: number) {
    if (imported) {
      const factor = value / length
      const positions = imported.mesh.positions.map(p => scale(p, factor))
      if (positions.some(p => p.some(x => Math.abs(x) > 1e9))) {
        setInvalid(true)
        return
      }
      setImported({...imported, mesh:{...imported.mesh,positions}, options:{...imported.options,scale:imported.options.scale*factor}})
    }
    resize(value)
  }
  function select(id: string) {
    setSelected(id)
    if (!id.startsWith('P')) setDisplay(previous => ({ ...previous, isolated: false }))
  }
  return <div className="flex min-h-[36rem] flex-col gap-5 xl:h-full" onKeyDown={event => {
    if (event.key === 'Escape') select('')
  }}>
    <PageHeading title="Sculpture Designer" description="Inspect flat panels, shared edges and fold angles." />
    <SculptureToolbar configuration={imported ? {...imported,display:config.display} : config} load={load} invalid={invalid}/>
    <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[12rem_minmax(0,1fr)_17rem]">
      <ModelControls key={generation} setInvalid={setInvalid} resize={changeSize} filename={imported?.filename}
        {...{model, name, length, display, selected, settings}} configure={next => {
        setSettings(next)
        select('')
      }} choose={next => {
        setName(next)
        select('')
      }} change={next => {
        setDisplay(next)
        if ((display.edges && !next.edges && selected.startsWith('E')) ||
            (display.surfaces && !next.surfaces && selected.startsWith('P'))) select('')
      }}/>
      <SculptureViewport {...{model, display, selected, select}} generation={generation} />
      <PropertiesInspector {...{model, selected, select}} />
    </div>
  </div>
}
