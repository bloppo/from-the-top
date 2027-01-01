import { useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import PrintSheet from './PrintSheet'
import { batchSize, type PrintLayout } from './printLayout'
import type { ExportSettings } from './types'
import './sculpturePrint.css'

export default function PrintPreview({layout,settings}:{layout:PrintLayout,settings:ExportSettings}) {
  const [page,go] = useState(0)
  const [printing,setPrinting] = useState(false)
  const index = Math.min(page,layout.count-1)
  const start = Math.floor(index/batchSize)*batchSize
  const end = Math.min(layout.count,start+batchSize)
  function print() {
    const done = () => setPrinting(false)
    window.addEventListener('afterprint',done,{once:true})
    flushSync(() => setPrinting(true))
    window.print()
  }
  const button = 'rounded-md bg-blue-100 px-3 py-1.5 text-blue-900 disabled:opacity-40'
  return <section className="flex min-h-80 min-w-0 flex-col overflow-auto rounded-xl bg-slate-200 p-3">
    <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
      <button className={button} disabled={!index} onClick={() => go(index-1)}>Previous</button>
      <input className="w-20 rounded bg-white p-1" type="number" min={1} max={layout.count} aria-label="Sheet number"
        value={index+1} onChange={e => go(Math.max(0,Math.min(layout.count,Math.floor(Number(e.target.value)))-1))}/>
      of {layout.count}
      <button className={button} disabled={index+1 === layout.count} onClick={() => go(index+1)}>Next</button>
      <button className="rounded-md bg-blue-800 px-3 py-1.5 text-white" onClick={print}>
        Print {layout.count > batchSize ? 'sheets '+(start+1)+'–'+end : 'or save PDF'}
      </button>
    </div>
    <div className="sculpture-preview min-h-64 flex-1">
      <PrintSheet {...{layout,settings,index}}/>
    </div>
    {printing && createPortal(<div id="sculpture-print">
      <style>{'@page { size: '+layout.width+'mm '+layout.height+'mm; margin: 0; }'}</style>
      {Array.from({length:end-start},(_,i) => <PrintSheet key={i} layout={layout} settings={settings} index={start+i}/>)}
    </div>,document.body)}
  </section>
}
