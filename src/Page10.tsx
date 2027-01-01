import { useMemo, useState } from 'react'
import { PageHeading } from './PageShell'
import { icosahedron } from './sculpture-designer/icosahedron'
import SculptureViewport from './sculpture-designer/SculptureViewport'
import ModelControls from './sculpture-designer/ModelControls'
import PropertiesInspector from './sculpture-designer/PropertiesInspector'

export default function Page10() {
  const [length, resize] = useState(100)
  const [selected, select] = useState('')
  const [display, setDisplay] = useState({ surfaces: true, edges: true, labels: true })
  const model = useMemo(() => icosahedron(length), [length])
  return <div className="flex min-h-[36rem] flex-col gap-5 xl:h-full" onKeyDown={event => {
    if (event.key === 'Escape') select('')
  }}>
    <PageHeading title="Sculpture Designer" description="Inspect flat panels, shared edges and fold angles." />
    <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[12rem_minmax(0,1fr)_17rem]">
      <ModelControls {...{model, display, resize}} change={next => {
        setDisplay(next)
        if ((!next.edges && selected.startsWith('E')) || (!next.surfaces && selected.startsWith('P'))) select('')
      }}/>
      <SculptureViewport {...{model, display, selected, select}} />
      <PropertiesInspector {...{model, selected, select}} />
    </div>
  </div>
}
