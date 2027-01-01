import { useMemo, useState } from 'react'
import { PageHeading } from './PageShell'
import { solid } from './sculpture-designer/solids'
import { initialSettings } from './sculpture-designer/tessellation'
import type { SolidName } from './sculpture-designer/types'
import SculptureViewport from './sculpture-designer/SculptureViewport'
import ModelControls from './sculpture-designer/ModelControls'
import PropertiesInspector from './sculpture-designer/PropertiesInspector'

export default function Page10() {
  const [length, resize] = useState(100)
  const [name, setName] = useState<SolidName>('Icosahedron')
  const [selected, setSelected] = useState('')
  const [display, setDisplay] = useState({ surfaces: true, edges: true, labels: true, separation: 0, isolated: false })
  const [settings, setSettings] = useState(initialSettings)
  const model = useMemo(() => solid(name, length, settings), [name, length, settings])
  function select(id: string) {
    setSelected(id)
    if (!id.startsWith('P')) setDisplay(previous => ({ ...previous, isolated: false }))
  }
  return <div className="flex min-h-[36rem] flex-col gap-5 xl:h-full" onKeyDown={event => {
    if (event.key === 'Escape') select('')
  }}>
    <PageHeading title="Sculpture Designer" description="Inspect flat panels, shared edges and fold angles." />
    <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[12rem_minmax(0,1fr)_17rem]">
      <ModelControls {...{model, name, length, display, resize, selected, settings}} configure={next => {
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
