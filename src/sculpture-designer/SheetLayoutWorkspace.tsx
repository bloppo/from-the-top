import { useEffect, useRef, useState } from 'react'
import LaserWorkspace, { type LaserPreferences } from './LaserWorkspace'
import { defaultMaterial } from './materialProfiles'
import SheetControls from './SheetControls'
import SheetPreview from './SheetPreview'
import SheetProperties from './SheetProperties'
import PrintPreview from './PrintPreview'
import { printLayout } from './printLayout'
import { sheetPatterns } from './sheetExport'
import type { SheetLayout } from './sheetValidation'
import type { Placement } from './sheetGeometry'
import type { Sculpture, TabSession, ExportSettings, NestingSettings } from './types'

type Props = LaserPreferences & {model:Sculpture,tabs:TabSession,output:ExportSettings,sheet:NestingSettings,
  setSheet:(s:NestingSettings)=>void,setTabs:(t:TabSession)=>void}

export default function SheetLayoutWorkspace({model,tabs,output,sheet,setSheet,setTabs,laser,setLaser}:Props) {
  const [preparing,prepare] = useState(false)
  const [result,setResult] = useState<{layout:SheetLayout,model:Sculpture,tabs:TabSession,
    sheet:NestingSettings,output:ExportSettings}>()
  const layout = result?.model===model && result.sheet===sheet && result.tabs===tabs &&
    result.output===output ? result.layout : undefined
  const [progress,setProgress] = useState<number>()
  const [error,setError] = useState('')
  const [index,go] = useState(0)
  const [printing,print] = useState(false)
  const [selected,select] = useState<Placement>()
  const job = useRef<{worker?:Worker}|undefined>(undefined)
  useEffect(() => () => {
    job.current?.worker?.terminate()
    job.current = undefined
  },[])
  function cancel() {
    job.current?.worker?.terminate()
    job.current = undefined
    setProgress(undefined)
  }
  function invalidate() {
    cancel()
    setResult(undefined)
    setError('')
    select(undefined)
    print(false)
    go(0)
  }
  async function generate() {
    invalidate()
    const token:{worker?:Worker} = {}
    job.current = token
    setProgress(0)
    try {
      const {createWorker} = await import('./sheetWorker')
      if (job.current!==token) return
      const worker = token.worker = createWorker()
      worker.onmessage = ({data}) => {
        if (job.current!==token) return
        if (data.progress!==undefined) return setProgress(data.progress)
        cancel()
        if (data.error) setError(data.error)
        else setResult({layout:data.layout,model,tabs,output,sheet})
      }
      worker.onerror = () => {
        if (job.current!==token) return
        cancel()
        setError('Unable to run sheet layout. Reload and try again.')
      }
      worker.postMessage({model,tabs,output,sheet})
    } catch (e) {
      if (job.current!==token) return
      cancel()
      setError(e instanceof Error ? e.message : 'Cannot generate layout.')
    }
  }
  if (preparing && layout && !layout.unplaced.length) return <LaserWorkspace source={{layout,sheet}}
    initial={index} {...{laser,setLaser}} close={() => prepare(false)}/>
  const page = layout?.sheets[index]
  const patterns = sheetPatterns(layout?.sheets ?? [],sheet)
  function navigate(i:number) {go(i);select(undefined)}
  return <div className="grid min-h-0 gap-3 text-sm xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <SheetControls {...{sheet,generate,cancel,progress}} material={tabs.material ?? defaultMaterial}
      setSheet={next => {invalidate();setSheet(next)}}
      changeMaterial={material => {invalidate();setTabs({...tabs,material})}}/>
    <section className="flex min-h-0 min-w-0 flex-col gap-2 rounded-xl bg-slate-100 p-3">
      {error ? <p role="alert" className="text-red-800">{error}</p> : printing && layout ?
        <><button onClick={() => print(false)}>Back to layout</button>
          <PrintPreview layout={printLayout(patterns,output)} settings={output}/></> :
        page ? <>
          <div className="flex justify-center gap-4">
            <button disabled={!index} onClick={() => navigate(index-1)}>Previous</button>
            Sheet {index+1} of {patterns.length}
            <button disabled={index+1===patterns.length} onClick={() => navigate(index+1)}>Next</button>
          </div>
          <SheetPreview key={index} {...{page,selected,select,output}} s={sheet}/>
        </> : <p className="m-auto">{progress!==undefined ? 'Arranging parts…' : layout ? 'No parts fit this stock.' : 'Choose stock and generate a layout.'}</p>}
    </section>
    {layout && <SheetProperties openLaser={() => prepare(true)} {...{layout,patterns,index,output,selected}} print={() => print(true)}/>}
  </div>
}
