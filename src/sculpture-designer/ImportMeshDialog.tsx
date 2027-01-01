import { useMemo, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { readMesh } from './meshImport'
import { normalizeMesh, units } from './meshNormalization'
import { validTopology, workingLimit } from './meshValidation'
import SimplificationControls from './SimplificationControls'
import { bounds } from './geometry'
import MeshValidationReport from './MeshValidationReport'
import { blank } from './persistence'
import type { ImportedConfiguration, ImportSettings } from './types'

type Source = Awaited<ReturnType<typeof readMesh>>
type Props = { close: () => void, apply: (config: ImportedConfiguration, original?: ImportedConfiguration) => void }

export default function ImportMeshDialog({ close, apply }: Props) {
  const [source, setSource] = useState<Source>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const sequence = useRef(0)
  const [unit, setUnit] = useState<ImportSettings['units']>('mm')
  const [target, setTarget] = useState('')
  const [center, setCenter] = useState(true)
  const [merge, setMerge] = useState(true)
  async function choose(file?: File) {
    if (!file) return
    const token = ++sequence.current
    setSource(undefined)
    setError('')
    setBusy(true)
    setTarget('')
    try {
      const result = await readMesh(file)
      if (token !== sequence.current) return
      setUnit(result.format === 'GLB' ? 'm' : 'mm')
      setSource(result)
    } catch (reason) {
      if (token === sequence.current) setError(reason instanceof Error ? reason.message : 'Cannot read file.')
    } finally {
      if (token === sequence.current) setBusy(false)
    }
  }
  const preview = useMemo(() => {
    if (!source) return
    try {
      const {size,longest} = bounds(source.raw.positions)
      const height = size[1] || longest
      const scale = target === '' ? 1 : Number(target)/(height*units[unit])
      if (!Number.isFinite(scale) || scale <= 0) throw new Error('Enter a positive size.')
      const options = {units:unit,center,mergeVertices:merge,scale}
      const {mesh,report} = normalizeMesh(source.raw,options)
      return {mesh,report,options,size:bounds(mesh.positions).size,flat:!size[1]}
    } catch (reason) {
      return {error:reason instanceof Error ? reason.message : 'Invalid mesh'}
    }
  }, [source,unit,target,center,merge])
  const result = preview?.mesh ? preview : undefined
  const design: ImportedConfiguration | undefined = source && result ? {
    geometryVersion:2,modelType:'Imported',unit:'mm',filename:source.filename,
    format:source.format,options:result.options,mesh:result.mesh,display:{...blank.display},
  } : undefined
  const oversized = !!result && result.mesh.triangles.length > workingLimit
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="max-h-[92dvh] overflow-y-auto" onKeyDown={e => e.stopPropagation()}>
      <DialogTitle>Import 3D model</DialogTitle>
      <DialogDescription>Local OBJ or self-contained static GLB · 25 MB · 100,000 source triangles. Materials are ignored.</DialogDescription>
      <label className="cursor-pointer rounded-lg border-2 border-dashed border-blue-300 bg-blue-50 p-5 text-center text-blue-900"
        onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void choose(e.dataTransfer.files[0]) }}>
        Drop a file here or browse
        <input type="file" className="mt-2 block w-full text-sm" accept=".obj,.glb"
          onChange={e => { void choose(e.target.files?.[0]); e.target.value = '' }}/>
      </label>
      {busy && <p role="status">Reading geometry…</p>}
      {source && <>
        <strong className="break-all">{source.filename}</strong>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <label>Source units<select className="block w-full rounded border p-2" value={unit}
            onChange={e => setUnit(e.target.value as ImportSettings['units'])}>
            {Object.keys(units).map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>Target {result?.flat ? 'span' : 'height'} (mm)
            <input type="number" step="any" placeholder="Original size" className="block w-full rounded border p-2"
              value={target} onChange={e => setTarget(e.target.value)}/>
          </label>
          <label><input type="checkbox" checked={center} onChange={e => setCenter(e.target.checked)}/> Center model</label>
          <label><input type="checkbox" checked={merge} onChange={e => setMerge(e.target.checked)}/> Merge coincident vertices</label>
        </div>
      </>}
      {(error || preview?.error) && <p role="alert" className="text-red-800">{error || preview?.error}</p>}
      {result && <>
        <p className="text-sm">{result.mesh.positions.length} vertices · {result.mesh.triangles.length} triangles<br/>
          {result.size.map(x => x.toFixed(2)).join(' × ')} mm (X, Y, Z)</p>
        <MeshValidationReport report={result.report}/>
        {design && oversized && validTopology(result.report) &&
          <SimplificationControls key={design.filename} mesh={result.mesh} apply={reduction =>
            apply({...design,mesh:reduction.mesh,simplification:reduction.metadata},design)}/>}
      </>}
      <div className="flex justify-end gap-3">
        <button className="rounded border px-3 py-2" onClick={close}>Cancel</button>
        {!oversized && <button className="rounded bg-blue-800 px-3 py-2 text-white disabled:opacity-50"
          disabled={!result || !validTopology(result.report)} onClick={() => { if (design) apply(design) }}>Import</button>}
      </div>
    </DialogContent>
  </Dialog>
}
