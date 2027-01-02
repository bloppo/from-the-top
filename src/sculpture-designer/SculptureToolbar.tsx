import { useEffect, useState } from 'react'
import { useAuth } from '../auth'
import { deleteDesign, duplicateDesign, openDesign, renameDesign, saveDesign } from './api'
import { settingsError } from './exportSettings'
import { blank, matches } from './persistence'
import ImportMeshDialog from './ImportMeshDialog'
import ImageGenerationDialog from './ImageGenerationDialog'
import SculptureDialog, { type Action } from './SculptureDialog'
import type { Configuration, ImportedConfiguration, SavedDesign, Workspace } from './types'

type Props = { configuration: Configuration, load: (value: Configuration, original?: ImportedConfiguration) => void, invalid: boolean, previewing?: boolean }

type Navigation = { workspace?: Workspace, switchTo?: (name: Workspace) => void }

export default function SculptureToolbar({ configuration, load, invalid, previewing, workspace, switchTo }: Props & Navigation) {
  const { permissions } = useAuth()
  const [current, setCurrent] = useState<SavedDesign>()
  const [action, setAction] = useState<Action>()
  const [importing, setImporting] = useState(false)
  const [generating,setGenerating] = useState(false)
  const error = configuration.fabrication && settingsError(configuration.fabrication)
  const dirty = invalid || !matches(configuration, current?.configuration ?? blank)
  const create = permissions.includes('sculpture:create')
  const update = permissions.includes('sculpture:update')
  const remove = permissions.includes('sculpture:delete')
  const discard = () => !dirty || window.confirm('Discard unsaved changes to this sculpture?')

  useEffect(() => {
    if (!dirty) return
    function leave(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element && event.target.closest('a')
      if (link && link.target !== '_blank' && link.pathname !== location.pathname &&
          !window.confirm('Discard unsaved changes to this sculpture?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload',leave)
    document.addEventListener('click',follow,true)
    return () => {
      window.removeEventListener('beforeunload',leave)
      document.removeEventListener('click',follow,true)
    }
  }, [dirty])

  function replace(design?: SavedDesign) {
    load(design?.configuration ?? blank)
    setCurrent(design)
  }

  async function submit(name: string, description: string, id?: string) {
    if (action === 'Open' && id) {
      if (discard()) replace(await openDesign(id))
    } else if (action === 'Save' || action === 'Save As') {
      setCurrent(await saveDesign({name, description, configuration}, action === 'Save' ? current : undefined))
    } else if (current && action === 'Rename') {
      setCurrent(await renameDesign(current, name))
    } else if (current && action === 'Duplicate') {
      if (discard()) replace(await duplicateDesign(current, name))
    } else if (current && action === 'Delete') {
      await deleteDesign(current)
      replace()
    }
  }

  const button = 'rounded-md bg-blue-100 px-3 py-1.5 font-medium text-blue-900 hover:bg-blue-200 disabled:opacity-50'
  return <section aria-label="Sculpture management" className="flex flex-wrap items-center gap-2 text-sm">
    <button className={button} onClick={() => { if (discard()) replace() }}>New</button>
    <button className={button} onClick={() => setAction('Open')}>Open</button>
    <button className={button} onClick={() => setImporting(true)}>Import</button>
    <button className={button} onClick={() => setGenerating(true)}>Image to 3D</button>
    {generating && <ImageGenerationDialog close={() => setGenerating(false)} apply={config => {
      if (!discard()) return
      load(config)
      setCurrent(undefined)
      setGenerating(false)
    }}/>}
    {importing && <ImportMeshDialog close={() => setImporting(false)} apply={(config, original) => {
      if (!discard()) return
      load(config, original)
      setCurrent(undefined)
      setImporting(false)
    }}/>}
    {(current ? update : create) && <button className={button} disabled={invalid || previewing || !!error} onClick={() => setAction('Save')}>Save</button>}
    {create && <button className={button} disabled={invalid || previewing || !!error} onClick={() => setAction('Save As')}>Save As</button>}
    {current && create && <button className={button} onClick={() => setAction('Duplicate')}>Duplicate</button>}
    {current && update && <button className={button} onClick={() => setAction('Rename')}>Rename</button>}
    {current && remove && <button className="rounded-md px-3 py-1.5 text-red-800 hover:bg-red-50"
      onClick={() => setAction('Delete')}>Delete</button>}
    <p className="min-w-0 break-words text-slate-600" role="status">
      <strong>{current?.name ?? 'Untitled'}</strong>{current && ' · Revision ' + current.revision}
      {dirty ? ' · Unsaved changes' : current ? ' · Saved' : ''}
    </p>
    {action && <SculptureDialog {...{action, current, submit}} close={() => setAction(undefined)}/>}
    {switchTo && <div className="ml-auto flex rounded-lg bg-slate-100 p-1">
      {(['3D Model','Flat Panels','Pattern Library','Assembly','Gussets','Ribs','Sheet Layout','Export & Print'] as const).map(name =>
        <button key={name} disabled={invalid || previewing} aria-pressed={workspace === name}
          onClick={() => switchTo(name)}
          className="rounded-md px-3 py-1.5 font-medium hover:bg-blue-100 aria-pressed:bg-blue-800 aria-pressed:text-white disabled:opacity-50">
          {name}
        </button>)}
    </div>}
    {error && <small className="text-red-800">{error}</small>}
  </section>
}
