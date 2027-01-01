import { useMemo, useState } from 'react'
import { PageHeading } from './PageShell'
import { solid } from './sculpture-designer/solids'
import { blank, restore, serialize } from './sculpture-designer/persistence'
import type { Configuration } from './sculpture-designer/types'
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
  function load(configuration: Configuration) {
    const restored = restore(configuration)
    setName(restored.name)
    resize(restored.length)
    setSettings(restored.settings)
    setDisplay(restored.display)
    setSelected('')
    setInvalid(false)
    reset(value => value + 1)
  }
  const model = useMemo(() => solid(name, length, settings), [name, length, settings])
  function select(id: string) {
    setSelected(id)
    if (!id.startsWith('P')) setDisplay(previous => ({ ...previous, isolated: false }))
  }
  return <div className="flex min-h-[36rem] flex-col gap-5 xl:h-full" onKeyDown={event => {
    if (event.key === 'Escape') select('')
  }}>
    <PageHeading title="Sculpture Designer" description="Inspect flat panels, shared edges and fold angles." />
    <SculptureToolbar configuration={serialize(name,length,settings,display)} load={load} invalid={invalid}/>
    <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[12rem_minmax(0,1fr)_17rem]">
      <ModelControls key={generation} setInvalid={setInvalid} {...{model, name, length, display, resize, selected, settings}} configure={next => {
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
      <SculptureViewport {...{model, display, selected, select}} />
      <PropertiesInspector {...{model, selected, select}} />
    </div>
  </div>
}
