import { useState } from 'react'
import { createERPage } from 'virtual:er-preview'
import { createPreviewApi } from './previewApi'
import { previewData } from './previewData'
import { button, input, type Model } from './types'

export default function LivePreview({ model, close }: { model: Model, close: () => void }) {
  const [version, reset] = useState(0)
  return <Session key={version} model={model} close={close} reset={() => reset(version + 1)}/>
}

function Session({ model, close, reset }: { model: Model, close: () => void, reset: () => void }) {
  const [data] = useState(() => previewData(model))
  const [selected, select] = useState(0)
  return <section className="space-y-4 rounded-lg border border-blue-200 p-4">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="font-semibold">Live Preview</h2>
      <select aria-label="Preview table" className={input} value={selected} onChange={e => select(Number(e.target.value))}>
        {data.tables.map(({ table }, i) => <option key={table.id} value={i}>{table.name}</option>)}
      </select>
      <button className={button} onClick={reset}>Reset sample data</button>
      <button className={button} onClick={close}>Close preview</button>
    </div>
    <p className="text-sm text-slate-600">Temporary sample records only. Defaults and constraints are simulated. Closing discards all changes.</p>
    <PreviewPage key={selected} data={data} selected={selected}/>
  </section>
}

function PreviewPage({ data, selected }: { data: ReturnType<typeof previewData>, selected: number }) {
  const [Page] = useState(() => createERPage(createPreviewApi(data.tables, data.tables[selected])))
  return <Page permissions={data.permissions}/>
}
