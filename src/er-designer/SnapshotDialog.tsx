import { useState } from 'react'
import { button, input } from './types'

type Props = {
  duplicate: boolean
  cancel: () => void
  save: (name: string, notes: string) => void
}

export default function SnapshotDialog({ duplicate, cancel, save }: Props) {
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  return <form className="grid gap-4 text-sm" onSubmit={e => {
    e.preventDefault()
    if (name.trim()) save(name.trim(), notes.trim())
  }}>
    <label>{duplicate ? 'New model name' : 'Snapshot name'}
      <input required maxLength={80} className={input} value={name} onChange={e => setName(e.target.value)}/>
    </label>
    {!duplicate && <label>Notes (optional)
      <textarea className={input} rows={3} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)}/>
    </label>}
    <div className="flex justify-end gap-2">
      <button className={button} type="button" onClick={cancel}>Back</button>
      <button className={button} disabled={!name.trim()}>{duplicate ? 'Create copy' : 'Save snapshot'}</button>
    </div>
  </form>
}
