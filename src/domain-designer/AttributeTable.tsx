import type { Editor, Model } from './types'

type Props = {
  items: Model[]
  models: Model[]
  setEditor: (editor: Editor) => void
  canUpdate: boolean
  canDelete: boolean
}

export default function AttributeTable({ items, models, setEditor, canUpdate, canDelete }: Props) {
  return <div className="overflow-x-auto rounded-lg border border-blue-100">
    <table className="w-full min-w-[480px] text-left text-sm">
      <thead className="bg-blue-100 text-blue-950"><tr>
        {['Name', 'Type', 'Rules', 'Default', ...(canUpdate || canDelete ? ['Actions'] : [])].map(title =>
          <th key={title} className="p-2">{title}</th>)}
      </tr></thead>
      <tbody>{items.map(model => <tr key={model.id} className="border-t border-blue-100 odd:bg-blue-50">
        <td className="p-2 font-medium">{model.name}
          {model.direction && <span className="ml-2 rounded bg-blue-100 px-1 text-xs text-blue-900">{model.direction}</span>}<p className="text-xs font-normal text-slate-600">{model.description}</p></td>
        <td className="p-2">{model.typeId ? models.find(m => m.id === model.typeId)?.name : model.dataType}
          <p className="text-xs text-slate-600">{model.enumValues?.join(', ')}</p></td>
        <td className="p-2">{[model.identifier && 'Identifier', model.required ? 'Required' : 'Optional',
          model.unique && 'Unique'].filter(Boolean).join(', ')}</td>
        <td className="p-2">{model.defaultValue || '—'}</td>
        {(canUpdate || canDelete) && <td className="p-2 whitespace-nowrap">
          {canUpdate && <button aria-label={'Edit ' + model.name} className="mr-3 text-blue-800 hover:underline"
            onClick={() => setEditor({ action: 'edit', model })}>Edit</button>}
          {canDelete && <button aria-label={'Delete ' + model.name} className="text-red-700 hover:underline"
            onClick={() => setEditor({ action: 'delete', model })}>Delete</button>}
        </td>}
      </tr>)}</tbody>
    </table>
  </div>
}
