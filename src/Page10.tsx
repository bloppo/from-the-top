import { useMemo, useState } from 'react'
import { PageHeading } from './PageShell'
import { solid } from './sculpture-designer/solids'
import { blank, restore, serialize } from './sculpture-designer/persistence'
import type { Configuration, ImportedConfiguration, Workspace } from './sculpture-designer/types'
import { defaultTabs } from './sculpture-designer/tabAssignment'
import SheetLayoutWorkspace from './sculpture-designer/SheetLayoutWorkspace'
import { defaultLaser } from './sculpture-designer/laserSettings'
import { defaultSheet } from './sculpture-designer/sheetSettings'
import ExportWorkspace from './sculpture-designer/ExportWorkspace'
import { defaultOutput } from './sculpture-designer/exportSettings'
import FlatPanelWorkspace from './sculpture-designer/FlatPanelWorkspace'
import RibWorkspace from './sculpture-designer/RibWorkspace'
import GussetWorkspace from './sculpture-designer/GussetWorkspace'
import AssemblyWorkspace from './sculpture-designer/AssemblyWorkspace'
import { importedSculpture } from './sculpture-designer/meshNormalization'
import { bounds, scale } from './sculpture-designer/geometry'
import { workingLimit } from './sculpture-designer/meshValidation'
import SimplificationControls from './sculpture-designer/SimplificationControls'
import SculptureToolbar from './sculpture-designer/SculptureToolbar'
import SculptureViewport from './sculpture-designer/SculptureViewport'
import ModelControls from './sculpture-designer/ModelControls'
import PropertiesInspector from './sculpture-designer/PropertiesInspector'

export default function Page10() {
  const [rib,setRib] = useState('')
  const [gusset,setGusset] = useState('')
  const [laser,setLaser] = useState(defaultLaser)
  const [sheet,setSheet] = useState(defaultSheet)
  const [output,setOutput] = useState(defaultOutput)
  const [tabs,setTabs] = useState(defaultTabs)
  const [workspace, setWorkspace] = useState<Workspace>('3D Model')
  const [length, resize] = useState(blank.edgeLength)
  const [name, setName] = useState(blank.modelType)
  const [selected, setSelected] = useState('')
  const [display, setDisplay] = useState(() => restore(blank).display)
  const [settings, setSettings] = useState(() => restore(blank).settings)
  const [invalid, setInvalid] = useState(false)
  const [generation, reset] = useState(0)
  const [imported, setImported] = useState<ImportedConfiguration>()
  const [original, setOriginal] = useState<ImportedConfiguration>()
  const [previewing, setPreviewing] = useState(false)
  function load(configuration: Configuration, source?: ImportedConfiguration) {
    const restored = restore(configuration)
    setWorkspace('3D Model')
    setRib('')
    setGusset('')
    setOriginal(source ?? restored.imported)
    setImported(restored.imported)
    setName(restored.name)
    resize(restored.length)
    setSettings(restored.settings)
    setDisplay(restored.display)
    setTabs(restored.fabrication.tabs)
    setLaser(restored.fabrication.laser ?? defaultLaser)
    setSheet(restored.fabrication.sheet ?? defaultSheet)
    setOutput(restored.fabrication.output)
    setSelected('')
    setInvalid(false)
    reset(value => value + 1)
  }
  const model = useMemo(() => imported ? importedSculpture(imported.mesh) : solid(name, length, settings),
    [imported, name, length, settings])
  const config = serialize(name, length, settings, display)
  function accept(next: ImportedConfiguration) {
    setTabs({...defaultTabs,material:tabs.material})
    setImported(next)
    resize(bounds(next.mesh.positions).longest)
    setInvalid(false)
    select('')
    reset(value => value + 1)
  }
  function changeSize(value: number) {
    if (imported) {
      const factor = value / length
      const positions = imported.mesh.positions.map(p => scale(p, factor))
      if (positions.some(p => p.some(x => Math.abs(x) > 1e9))) {
        setInvalid(true)
        return
      }
      const resized = {...imported, mesh:{...imported.mesh,positions}, options:{...imported.options,scale:imported.options.scale*factor}}
      setImported(resized)
      if (original === imported) setOriginal(resized)
      else if (original) {
        setOriginal({...original, mesh:{...original.mesh, positions:original.mesh.positions.map(p => scale(p,factor))},
          options:{...original.options,scale:original.options.scale*factor}})
      }
    }
    resize(value)
  }
  function select(id: string) {
    setRib('')
    setGusset('')
    setSelected(id)
    if (!id.startsWith('P')) setDisplay(previous => ({ ...previous, isolated: false }))
  }
  return <div className="flex min-h-[36rem] flex-col gap-5 xl:h-full" onKeyDown={event => {
    if (event.key === 'Escape' && (workspace === '3D Model' || workspace === 'Assembly')) select('')
  }}>
    <PageHeading title="Sculpture Designer" description="Inspect flat panels, shared edges and fold angles." />
    <SculptureToolbar configuration={{...(imported ? {...imported,display:config.display} : config),fabrication:{tabs,output,sheet,laser}}}
      load={load} invalid={invalid} previewing={previewing} workspace={workspace} switchTo={setWorkspace}/>
    {workspace === 'Sheet Layout' ? <SheetLayoutWorkspace {...{model,tabs,output,sheet,setSheet,setTabs,laser,setLaser}}/> :
    workspace === 'Ribs' ? <RibWorkspace {...{model,tabs,setTabs}} selected={rib} select={setRib}
      exportOne={id => {setRib(id); setOutput({...output,scope:'Selected rib'}); setWorkspace('Export & Print')}}/> :
    workspace === 'Gussets' ? <GussetWorkspace {...{model,tabs,setTabs}} selected={gusset || selected} select={setGusset}
      exportOne={id => {setGusset(id); setOutput({...output,scope:'Selected gusset'}); setWorkspace('Export & Print')}}/> :
    workspace === 'Export & Print' ? <ExportWorkspace {...{model,selected,select,tabs,gusset,setGusset,rib,setRib,laser,setLaser}} settings={output} change={setOutput}/> :
    workspace === 'Assembly' ? <AssemblyWorkspace {...{model,selected,select,tabs}} openFlat={() => setWorkspace('Flat Panels')}/> :
    workspace !== '3D Model' ? <FlatPanelWorkspace {...{model,selected,select,tabs,setTabs}} library={workspace === 'Pattern Library'}
      openExport={id => {
        select(id)
        setOutput({...output,scope:workspace === 'Pattern Library' ? 'Selected pattern' : 'Selected panel'})
        setWorkspace('Export & Print')
      }}
      openAssembly={id => {select(id);setWorkspace('Assembly')}}/> :
    <div className="grid min-h-0 gap-3 xl:flex-1 xl:grid-cols-[12rem_minmax(0,1fr)_17rem]">
      <ModelControls key={generation} setInvalid={setInvalid} resize={changeSize} filename={imported?.filename}
        {...{model, name, length, display, selected, settings}} configure={next => {
        setTabs({...defaultTabs,material:tabs.material})
        setSettings(next)
        select('')
      }} choose={next => {
        setTabs({...defaultTabs,material:tabs.material})
        setName(next)
        select('')
      }} change={next => {
        setDisplay(next)
        if ((display.edges && !next.edges && selected.startsWith('E')) ||
            (display.surfaces && !next.surfaces && selected.startsWith('P'))) select('')
      }}>
        {original && imported && !invalid && <>
          {imported.generation && <p className="rounded bg-blue-50 p-2 text-xs text-blue-900">
            {imported.generation.method==='Relief' ? 'Image relief' : 'Silhouette extrusion'} · {imported.generation.widthPixels} × {imported.generation.heightPixels} px
            <br/>{imported.generation.method==='Relief' ? 'Resolution '+imported.generation.settings.resolution :
              imported.generation.settings.channel+' · Threshold '+imported.generation.settings.threshold} · {imported.generation.settings.smoothing} smoothing passes
            {imported.generation.settings.invert && ' · Inverted'}
          </p>}
          {imported.simplification && <p className="text-xs text-slate-600">
            Accepted · {imported.simplification.originalPanels} → {imported.simplification.resultPanels} panels
            <br/>Estimated error · {imported.simplification.estimatedPercent.toFixed(3)}%
          </p>}
          <SimplificationControls mesh={original.mesh} pending={setPreviewing}
            reset={original !== imported && original.mesh.triangles.length <= workingLimit ? () => accept(original) : undefined}
            apply={result => accept({...original,mesh:result.mesh,simplification:result.metadata})}/>
        </>}
      </ModelControls>
      <SculptureViewport {...{model, display, selected, select}} generation={generation} />
      <PropertiesInspector {...{model, selected, select}} openFlat={invalid || previewing ? undefined : () => setWorkspace('Flat Panels')}
        openAssembly={invalid || previewing ? undefined : () => setWorkspace('Assembly')} />
    </div>}
  </div>
}
