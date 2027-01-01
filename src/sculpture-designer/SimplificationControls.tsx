import { lazy, Suspense, useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { workingLimit } from './meshValidation'
import type { MeshGeometry, Reduction, SimplificationSettings } from './types'

const Comparison = lazy(() => import('./SimplificationComparison'))

type Props = {
  mesh: MeshGeometry
  apply: (result: Reduction) => void
  reset?: () => void
  pending?: (active: boolean) => void
}

export default function SimplificationControls({mesh, apply, reset, pending}: Props) {
  const count = mesh.triangles.length
  const maximum = Math.min(count-1, workingLimit)
  const [target, setTarget] = useState(String(Math.min(maximum,500,Math.max(1,Math.floor(count/2)))))
  const [error, setError] = useState('1')
  const [lock, setLock] = useState(true)
  const [request, setRequest] = useState<SimplificationSettings>()
  const [result, setResult] = useState<Reduction>()
  const [failure, setFailure] = useState('')
  const valid = Number.isInteger(+target) && +target > 0 && +target <= maximum &&
    error !== '' && +error >= 0 && +error <= 100
  useEffect(() => {
    if (!request) return
    let active = true
    let worker: Worker | undefined
    pending?.(true)
    async function start() {
      try {
        const {default: WorkerClass} = await import('./simplification.worker?worker')
        if (!active) return
        worker = new WorkerClass()
        worker.onmessage = ({ data }) => {
          if (!active) return
          if (data.error) setFailure(data.error)
          else setResult(data.result)
          worker?.terminate()
        }
        worker.onerror = () => {
          if (active) setFailure('The simplification worker stopped. Try another target.')
          worker?.terminate()
        }
        worker.postMessage({mesh,settings:request})
      } catch {
        if (active) setFailure('Could not start the simplification worker.')
      }
    }
    void start()
    return () => {
      active = false
      worker?.terminate()
      pending?.(false)
    }
  }, [mesh,request,pending])

  function cancel() {
    setRequest(undefined)
    setResult(undefined)
    setFailure('')
  }

  if (count < 2) return null
  const field = 'block w-full rounded border border-slate-300 p-1.5'
  return <section className="space-y-2 rounded-lg bg-blue-50 p-2 text-sm">
    <h3 className="font-semibold text-blue-950">Mesh simplification</h3>
    <p>Original · {count.toLocaleString()} panels</p>
    <label className="block">Target panels
      <input type="number" className={field} min="1" max={maximum} value={target}
        onChange={e => setTarget(e.target.value)}/>
    </label>
    <input aria-label="Panel target slider" type="range" className="w-full accent-blue-700"
      min="1" max={maximum} value={target || 1} onChange={e => setTarget(e.target.value)}/>
    <div className="flex flex-wrap gap-1">
      {[50,100,250,500,1000].filter(n => n <= maximum).map(n =>
        <button key={n} className="rounded bg-blue-100 px-2 py-1 text-xs text-blue-900"
          onClick={() => setTarget(String(n))}>{n}</button>)}
    </div>
    <label className="block">Error tolerance (%)
      <input type="number" className={field} min="0" max="100" step="any" value={error} onChange={e => setError(e.target.value)}/>
    </label>
    <label className="block"><input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)}/> Preserve boundaries</label>
    {valid ? <p>{(100*(1-Number(target)/count)).toFixed(1)}% target reduction</p> :
      <p role="alert">Use 1–{maximum} panels and 0–100% tolerance.</p>}
    <button disabled={!valid} className="w-full rounded bg-blue-800 p-2 text-white disabled:opacity-50"
      onClick={() => setRequest({targetPanels:+target,errorPercent:+error,preserveBoundaries:lock})}>
      Preview simplification
    </button>
    {reset && <button className="w-full rounded bg-blue-100 p-2 text-blue-950" onClick={reset}>Reset simplification</button>}
    {count > workingLimit && <p className="text-xs">Reduce to 10,000 panels or fewer to edit. The full source stays available for another preview this session.</p>}
    {request && <Dialog open onOpenChange={open => { if (!open) cancel() }}>
      <DialogContent className="max-h-[94dvh] overflow-auto sm:max-w-4xl" onKeyDown={e => e.stopPropagation()}>
        <DialogTitle>Compare simplification</DialogTitle>
        <DialogDescription>Only Apply replaces the working geometry.</DialogDescription>
        {failure ? <p role="alert" className="text-red-800">{failure}</p> : result ?
          <Suspense fallback={<p role="status">Loading comparison…</p>}>
            <Comparison source={mesh} result={result}/>
          </Suspense> : <p role="status">Reducing and checking the mesh…</p>}
        <div className="flex justify-end gap-2">
          <button className="rounded border px-4 py-2" onClick={cancel}>Cancel</button>
          <button className="rounded bg-blue-800 px-4 py-2 text-white disabled:opacity-50"
            disabled={!result} onClick={() => { if (result) { cancel(); apply(result) } }}>Apply</button>
        </div>
      </DialogContent>
    </Dialog>}
  </section>
}
