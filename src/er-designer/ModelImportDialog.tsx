import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { request } from './api'
import ImportPreview from './ImportPreview'
import { fileLimit, parseModel } from './modelImport'
import { button, input, type Model } from './types'

type Props = { models: Model[], source?: Model, close: () => void, saved: (model: Model) => void }

export default function ModelImportDialog({ models, source, close, saved }: Props) {
  const [diagram, setDiagram] = useState(source)
  const [name, setName] = useState(source ? source.name.slice(0, 75) + ' copy' : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const conflict = models.some(m => m.name.toLowerCase() === name.trim().toLowerCase())
  const ready = diagram && name.trim() && !conflict && !busy

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create a copy.')
    } finally { setBusy(false) }
  }

  async function save() {
    if (!diagram || !ready) return
    const { tables, relationships, description } = diagram
    const data = { name: name.trim(), description }
    if (source) {
      saved(await request<Model>('POST', source.id + '/history/' + source.revision + '/duplicate', { name: data.name }))
    } else if (tables.length) {
      saved(await request<Model>('POST', 'import', { ...data, tables, relationships }))
    } else {
      // The diagram import endpoint requires a table. Empty backups use ordinary model creation.
      saved(await request<Model>('POST', '', data))
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogTitle>{source ? 'Duplicate model' : 'Import model'}</DialogTitle>
      <DialogDescription>Creates a new shared model with its own history. Existing models stay unchanged.</DialogDescription>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm">
        {!source && <label>ER model backup (.json)
          <input type="file" accept=".json,application/json" className={input} onChange={e => {
            const file = e.target.files?.[0]
            setDiagram(undefined)
            setName('')
            if (!file) return
            void run(async () => {
              if (file.size > fileLimit) throw new Error('Choose an ER model JSON file up to 100 KB.')
              const model = parseModel(await file.text())
              setDiagram(model)
              setName(model.name)
            })
          }}/>
          <span className="text-slate-600">For a ZIP backup, extract the JSON file first.</span>
        </label>}
        {diagram && <>
          <label>New model name<input className={input} maxLength={80} value={name}
            onChange={e => { setName(e.target.value); setError('') }}/></label>
          {conflict && <p role="alert" className="text-red-700">Model name already exists. Choose another name.</p>}
          {diagram.description && <p className="break-words">{diagram.description}</p>}
          <ImportPreview result={{ model: diagram, warnings: [], errors: [] }}/>
        </>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className={button} onClick={close}>Cancel</button>
          <button className={button} disabled={!ready} onClick={() => void run(save)}>
            {busy ? 'Working…' : source ? 'Create copy' : 'Import as new model'}
          </button>
        </div>
      </fieldset>
    </DialogContent>
  </Dialog>
}
