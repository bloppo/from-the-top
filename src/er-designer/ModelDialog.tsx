import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { button, input } from './types'

type Props = {
  title: string
  close: () => void
  submit: (data: FormData) => void
  error: string
  busy: boolean
  children?: ReactNode
  name?: string
  description?: string
}

export default function ModelDialog({ title, close, submit, error, busy, children, name, description }: Props) {
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>Changes are saved to this diagram only.</DialogDescription>
      <form className="grid gap-4 text-sm" onSubmit={event => {
        event.preventDefault()
        submit(new FormData(event.currentTarget))
      }}>
        {name !== undefined && <label>Name<input className={input} required maxLength={80} name="name" defaultValue={name} /></label>}
        <label>Description<textarea className={input} name="description" maxLength={1000} rows={2} defaultValue={description}/></label>
        {children}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={button} onClick={close} disabled={busy}>Cancel</button>
          <button className="rounded-md bg-blue-700 px-4 text-white" disabled={busy}>Save</button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}
