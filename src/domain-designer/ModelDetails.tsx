import { ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { childKinds, labels } from './types'
import type { Editor, Model } from './types'
import RelationshipPanel from './RelationshipPanel'
import AttributeTable from './AttributeTable'

const secondary = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50'
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

type Props = {
  selected: Model
  models: Model[]
  select: (item: Model) => void
  setEditor: (editor: Editor) => void
  canCreate: boolean
  canDelete: boolean
  canUpdate: boolean
}

export default function ModelDetails({ selected, models, select, setEditor, canCreate, canDelete, canUpdate }: Props) {
  const parent = models.find(m => m.id === selected.parentId)
  const children = models.filter(m => m.parentId === selected.id)
  const blocked = children.length ? 'Remove child records first.' :
    models.some(m => m.typeId === selected.id || m.links?.includes(selected.id)) ? 'Remove references to this record first.' :
    selected.rootFor && models.some(m => m.parentId === selected.parentId && m.id !== selected.id)
      ? 'Choose another root first.' : ''
  return (
    <section className="page-card min-w-0 space-y-5 wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-blue-800 uppercase">{selected.rootFor ? 'Aggregate root' : labels[selected.kind]}{selected.classification && ' · ' + selected.classification}</p>
          <h2 className="mt-1 text-2xl font-semibold">{selected.name}</h2>
          {parent && <button className="text-sm text-blue-700 hover:underline" onClick={() => select(parent)}>Back to {parent.name}</button>}
        </div>
        <div className="flex gap-2">
          {canUpdate && <button className={secondary} onClick={() => setEditor({ action: 'edit', model: selected })}><Pencil size={14} />Edit</button>}
          {canDelete && <button className={secondary + ' text-red-700 disabled:opacity-50'} disabled={!!blocked}
            title={blocked || undefined}
            onClick={() => setEditor({ action: 'delete', model: selected })}><Trash2 size={14} />Delete</button>}
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Description</h3>
        <p className="mt-1 text-sm whitespace-pre-wrap text-slate-600">{selected.description || 'No description yet.'}</p>
      </div>
      {selected.kind === 'context' && <div>
        <h3 className="text-sm font-semibold">Responsibilities</h3>
        {selected.responsibilities ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {selected.responsibilities.split('\n').filter(line => line.trim()).map((line, i) => <li key={i}>{line}</li>)}
        </ul> : <p className="text-sm text-slate-500">No responsibilities yet.</p>}
      </div>}
      <RelationshipPanel selected={selected} models={models} select={select} />
      {canDelete && blocked && <p className="text-xs text-slate-500">{blocked}</p>}
      {childKinds[selected.kind].map(childKind => {
        const items = children.filter(m => m.kind === childKind)
        const plural = childKind === 'entity' ? 'Entities' : labels[childKind] + 's'
        return <div key={childKind}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{plural} ({items.length})</h3>
            {canCreate && <button className={secondary} onClick={() => setEditor({ action: 'create', kind: childKind, parent: selected })}>
              <Plus size={15} /> New {labels[childKind].toLowerCase()}
            </button>}
          </div>
          {!items.length && <p className="text-sm text-slate-500">No {plural.toLowerCase()} yet.</p>}
          {items.length > 0 && (childKind === 'attribute' || childKind === 'parameter') ? <AttributeTable items={items} models={models} setEditor={setEditor}
            canUpdate={canUpdate} canDelete={canDelete} /> : items.map(item => <button key={item.id} onClick={() => select(item)}
            className="flex w-full items-center gap-3 border-t border-slate-200 py-3 text-left text-sm hover:bg-blue-50">
            <span className="flex-1 font-medium">{item.name}</span>
            <span className="text-slate-500">{item.rootFor ? 'Aggregate root' : item.classification}</span><ChevronRight size={16} />
          </button>)}
        </div>
      })}
      <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-200 pt-3 text-xs text-slate-500">
        <span>Created {date.format(new Date(selected.createdAt))}</span>
        <span>Updated {date.format(new Date(selected.updatedAt))}</span>
      </footer>
    </section>
  )
}
