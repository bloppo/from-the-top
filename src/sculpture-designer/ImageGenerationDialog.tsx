import { useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { ReductionViewport } from './SculptureViewport'
import ImageGenerationControls from './ImageGenerationControls'
import ImageGenerationProperties from './ImageGenerationProperties'
import SilhouetteControls from './SilhouetteControls'
import SilhouettePreview from './SilhouettePreview'
import SilhouetteProperties from './SilhouetteProperties'
import { defaultSilhouette, silhouetteError } from './silhouetteSettings'
import type { BinaryMask } from './binaryMask'
import type { ContourRegion } from './types'
import ImagePreview from './ImagePreview'
import { loadImage, type ImageSource } from './imageLoader'
import { defaultImageSettings, imageSettingsError } from './imageSettings'
import type { ReliefResult } from './imageGeneration'
import type { ImportedConfiguration } from './types'

type Props = {close:()=>void,apply:(design:ImportedConfiguration)=>void}
type Job = {worker?:Worker}

export default function ImageGenerationDialog({close,apply}:Props) {
  const [extrude,setExtrude] = useState(false)
  const [silhouette,setSilhouette] = useState(defaultSilhouette)
  const [mask,setMask] = useState<BinaryMask>()
  const [regions,setRegions] = useState<ContourRegion[]>()
  const [view,setView] = useState('3D')
  const [settings,setSettings] = useState(defaultImageSettings)
  const [source,setSource] = useState<ImageSource>()
  const [result,setResult] = useState<ReliefResult>()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState('')
  const job = useRef<Job|undefined>(undefined)
  useEffect(() => () => {
    job.current?.worker?.terminate()
    job.current = undefined
  },[])
  const issue = extrude ? silhouetteError(silhouette) : source && imageSettingsError({method:'Relief',widthPixels:source.widthPixels,heightPixels:source.heightPixels,settings})
  function clear() {
    job.current?.worker?.terminate()
    job.current = undefined
    setBusy('')
    setResult(undefined)
    setMask(undefined)
    setRegions(undefined)
    setView('3D')
    setError('')
  }
  function fail(token:Job,message:string) {
    if (job.current!==token) return
    clear()
    setError(message)
  }
  async function choose(file:File) {
    clear()
    setSource(undefined)
    const token:Job = {}
    job.current = token
    setBusy('Reading image…')
    try {
      const image = await loadImage(file)
      if (job.current!==token) return
      clear()
      setSource(image)
    } catch (e) {fail(token,e instanceof Error ? e.message : 'Cannot read image.')}
  }
  async function generate() {
    if (!source || issue) return
    clear()
    const token:Job = {}
    job.current = token
    setBusy(extrude ? 'Tracing and extruding…' : 'Generating relief…')
    try {
      const {createImageWorker} = await import('./imageWorker')
      if (job.current!==token) return
      const worker = token.worker = createImageWorker()
      worker.onmessage = ({data}) => {
        if (job.current!==token) return
        clear()
        setMask(data.mask)
        setRegions(data.regions)
        if (data.error) {
          setError(data.error)
          if (data.mask) setView('Mask')
          return
        }
        setResult(data.result)
      }
      worker.onerror = () => fail(token,'Cannot generate the model. Try a smaller image.')
      worker.postMessage({source,settings,silhouette:extrude ? silhouette : undefined})
    } catch (e) {fail(token,e instanceof Error ? e.message : 'Unable to start image processing.')}
  }
  return <Dialog open onOpenChange={open => {if (!open) close()}}>
    <DialogContent className="max-h-[94dvh] max-w-6xl overflow-auto" onKeyDown={e => e.stopPropagation()}>
      <DialogTitle>Image to 3D</DialogTitle>
      <DialogDescription>{extrude ? 'Trace a foreground outline and give it a constant depth.' :
        'Build a closed relief from brightness. Brighter pixels rise higher by default.'} Images stay in your browser.</DialogDescription>
      <div role="group" aria-label="Generation method" className="flex gap-2 text-sm">
        {['Relief','Silhouette Extrusion'].map((name,i) => <button key={name} aria-pressed={extrude===Boolean(i)}
          className="rounded-md bg-blue-100 px-3 py-1.5 text-blue-900 aria-pressed:bg-blue-800 aria-pressed:text-white"
          onClick={() => {if (extrude!==Boolean(i)) {clear();setExtrude(Boolean(i))}}}>{name}</button>)}
      </div>
      <div className="grid gap-4 text-sm lg:grid-cols-[14rem_minmax(0,1fr)_15rem]">
        <div className="space-y-3">
          <label className="block rounded-lg border border-dashed border-blue-300 bg-blue-50 p-3 text-blue-900">
            Source image · up to 25 MB
            <input type="file" accept=".jpg,.jpeg,.png,.webp" disabled={!!busy} className="mt-2 block w-full text-xs file:mr-2 file:cursor-pointer file:rounded file:bg-blue-800 file:p-2 file:text-white"
              onChange={e => {const file=e.target.files?.[0]; if (file) void choose(file); e.target.value=''}}/>
          </label>
          {source && <ImagePreview source={source}/>}
          <fieldset disabled={!!busy}>{extrude ?
            <SilhouetteControls settings={silhouette} change={next => {clear();setSilhouette(next)}}/> :
            <ImageGenerationControls settings={settings} change={next => {clear();setSettings(next)}}/>}</fieldset>
        </div>
        <div className="flex min-h-64 flex-col rounded-xl bg-slate-900 text-blue-50">
          {extrude && mask && <div className="flex justify-center gap-2 p-2">
            {['Mask','Outline','3D'].map(name => <button key={name} disabled={!result && name!=='Mask'}
              className="rounded-md px-3 py-1 aria-pressed:bg-blue-100 aria-pressed:text-blue-900 disabled:opacity-40"
              onClick={() => setView(name)} aria-pressed={view===name}>{name}</button>)}
          </div>}
          {extrude && mask && view!=='3D' ? <SilhouettePreview mask={mask} regions={view==='Outline' ? regions : undefined}/> :
          result ? <>
            <ReductionViewport original={result.design.mesh} mesh={result.design.mesh} expanded/>
            <p className="p-3 text-center text-xs">Drag to rotate · Scroll to zoom · Right-drag to pan</p>
          </> : <p role="status" className="m-auto p-6 text-center">{busy || (source ? 'Select Generate to preview the model.' : 'Choose a JPEG, PNG or WebP image.')}</p>}
        </div>
        <div className="space-y-3">
          {(issue || error) && <p role="alert" className="rounded bg-red-50 p-3 text-red-900">{issue || error}</p>}
          {extrude ? <SilhouetteProperties {...{mask,regions,result}}/> : source && !issue && <ImageGenerationProperties {...{source,settings,result}}/>}
          <p className="text-xs text-slate-600">Saved designs include the filename, dimensions, settings and mesh. The source image is excluded.</p>
        </div>
      </div>
      <div className="flex justify-end gap-3 text-sm">
        <button className="rounded border px-3 py-2" onClick={close}>Cancel</button>
        {busy ? <button className="rounded bg-blue-100 px-3 py-2 text-blue-900" onClick={clear}>Stop processing</button> :
          <button className="rounded bg-blue-100 px-3 py-2 text-blue-900 disabled:opacity-50" disabled={!source || !!issue}
            onClick={() => void generate()}>Generate</button>}
        <button className="rounded bg-blue-800 px-3 py-2 text-white disabled:opacity-50" disabled={!result}
          onClick={() => {if (result) apply(result.design)}}>Accept model</button>
      </div>
    </DialogContent>
  </Dialog>
}
