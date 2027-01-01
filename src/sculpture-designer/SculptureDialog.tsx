import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import SculptureLibrary from './SculptureLibrary'
import type { SavedDesign } from './types'

export type Action = 'Open' | 'Save' | 'Save As' | 'Rename' | 'Duplicate' | 'Delete'
type Props = {
  action: Action, current?: SavedDesign, close: () => void
  submit: (name: string, description: string, id?: string) => Promise<void>
}

export default function SculptureDialog({ action, current, close, submit }: Props) {
  const copy = action === 'Duplicate' || action === 'Save As'
  const [name, setName] = useState((current?.name ?? '') + (copy && current ? ' copy' : ''))
  const [description, setDescription] = useState(current?.description ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const remove = action === 'Delete'
  const library = action === 'Open'
  async function run(id?: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await submit(name.trim(), description.trim(), id)
      close()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to complete this action.')
      setBusy(false)
    }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className={library ? 'sm:max-w-3xl' : ''} onKeyDown={e => e.stopPropagation()}>
      <DialogTitle>{library ? 'Sculpture Library' : action + ' sculpture'}</DialogTitle>
      <DialogDescription>
        {library ? 'Choose a name to open its latest saved revision.' :
          remove ? 'Permanently delete “' + current?.name + '” from the shared library? This cannot be undone.' :
          action === 'Duplicate' ? 'Copy the saved revision under a new name.' : 'Use a unique name in the shared library.'}
      </DialogDescription>
      {library && <SculptureLibrary busy={busy} open={id => void run(id)}/>}
      <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (!library) void run() }}>
        {!library && !remove && <label>Name
          <input className="mt-1 block w-full rounded-md border p-2" value={name} required maxLength={100}
            disabled={busy} onChange={e => setName(e.target.value)}/>
        </label>}
        {(action === 'Save' || action === 'Save As') && <label>Design notes
          <textarea className="mt-1 block w-full rounded-md border p-2" value={description} maxLength={2000}
            disabled={busy} onChange={e => setDescription(e.target.value)}/>
        </label>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="rounded-md border px-3 py-2" disabled={busy} onClick={close}>Cancel</button>
          {!library && <button type="submit" disabled={busy || (!remove && !name.trim())}
            className={'rounded-md px-3 py-2 text-white disabled:opacity-50 ' + (remove ? 'bg-red-700' : 'bg-blue-800')}>
            {busy ? 'Working…' : action}
          </button>}
        </div>
      </form>
    </DialogContent>
  </Dialog>
}
