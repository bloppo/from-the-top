import { useState } from 'react'
import type { FormEvent } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import BehaviorDialog from './BehaviorDialog'
import AttributeDialog from './AttributeDialog'
import { classifications, dataTypes, labels, lineage, relations } from './types'
import type { Draft, Editor, Model } from './types'

type Props = {
  models: Model[]
  editor: Editor
  onClose: () => void
  onSave: (draft: Draft) => Promise<void>
}

const input = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal'

export default function ModelDialog({ models, editor, onClose, onSave }: Props) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const model = editor.action === 'create' ? undefined : editor.model
  const kind = editor.action === 'create' ? editor.kind : editor.model.kind
  const parent = editor.action === 'create' ? editor.parent : models.find(m => m.id === editor.model.parentId)
  const project = kind === 'context' && lineage(models, parent).find(m => m.kind === 'project')
  const contexts = project ? models.filter(m => m.kind === 'context' && m.id !== model?.id &&
    lineage(models, m).includes(project)) : []
  const typed = kind === 'attribute' || kind === 'parameter'
  const label = labels[kind].toLowerCase()
  const deleting = editor.action === 'delete'
  const title = (deleting ? 'Delete ' : model ? 'Edit ' : 'New ') + label

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const values = new FormData(event.currentTarget)
    function text(key: string) {
      const value = values.get(key)
      return typeof value === 'string' ? value.trim() : ''
    }
    const name = text('name')
    if (!deleting && !name) {
      setError('Enter a name.')
      return
    }
    setPending(true)
    setError('')
    try {
      await onSave({
        ...(relations[kind] && { links: values.getAll('links').map(String) }),
        ...(kind === 'parameter' && { direction: text('direction') === 'Output' ? 'Output' as const : 'Input' as const }),
        ...(typed && {
          dataType: dataTypes.find(t => t === text('dataType')), defaultValue: text('defaultValue'),
          enumValues: text('enumValues'), typeId: text('typeId'), identifier: values.has('identifier'),
          required: values.has('required') || values.has('identifier'), unique: values.has('unique') || values.has('identifier'),
        }),
        ...(values.has('makeRoot') && { makeRoot: true }),
        name, description: text('description'),
        classification: classifications.find(value => value === values.get('classification')),
        responsibilities: kind === 'context' ? text('responsibilities') : undefined,
      })
    } catch (e) {
      setPending(false)
      setError(e instanceof Error ? e.message : 'Unable to save changes.')
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="wrap-anywhere">
          {deleting ? 'Permanently delete “' + model?.name + '”? This cannot be undone.' :
            editor.action === 'create' && editor.parent ? 'Add to ' + editor.parent.name :
            'Give this ' + label + ' a unique name and describe its purpose.'}
        </DialogDescription>
        <form onSubmit={submit} className="grid gap-4 text-sm font-medium">
          {!deleting && <>
            <label>Name<input name="name" required maxLength={100} defaultValue={model?.name} className={input} /></label>
            {kind === 'domain' && <label>Domain type
              <select name="classification" defaultValue={model?.classification ?? 'Core'} className={input}>
                {classifications.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>}
            {kind === 'entity' && (model ? model.rootFor ? <p>Current aggregate root</p> :
              <label><input name="makeRoot" type="checkbox" /> Make this entity the aggregate root</label> :
              <p>The first entity becomes the aggregate root. Edit an entity to change the root.</p>)}
            {kind === 'context' && contexts.length > 0 && <fieldset className="grid gap-1">
              <legend>Depends on</legend>
              {contexts.map(item => <label key={item.id} className="flex items-center gap-2 font-normal">
                <input type="checkbox" name="links" value={item.id} defaultChecked={model?.links?.includes(item.id)} />
                {models.find(m => m.id === item.parentId)?.name} / {item.name}
              </label>)}
            </fieldset>}
            {kind !== 'context' && relations[kind] && parent && <BehaviorDialog kind={kind} model={model} parent={parent} models={models} />}
            {typed && parent && <AttributeDialog model={model} owner={parent} models={models} input={input} />}
            <label>Description<textarea name="description" maxLength={4000} rows={3} defaultValue={model?.description} className={input} /></label>
            {kind === 'context' && <label>Responsibilities
              <textarea name="responsibilities" maxLength={4000} rows={4} placeholder="One responsibility per line" defaultValue={model?.responsibilities} className={input} />
            </label>}
          </>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="action-secondary" disabled={pending} onClick={onClose}>Cancel</button>
            <button type="submit" disabled={pending} className={deleting ? 'rounded-md bg-red-700 px-5 py-2 text-white' : 'action-primary'}>
              {pending ? 'Saving…' : deleting ? 'Delete' : model ? 'Save changes' : 'Create ' + label}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
