import { relations } from './types'
import type { Kind, Model } from './types'

type Props = { kind: Kind; model?: Model; parent: Model; models: Model[] }

export default function BehaviorDialog({ kind, model, parent, models }: Props) {
  const siblings = models.filter(m => m.parentId === parent.id)
  return <div className="grid gap-3">
    {Object.entries(relations[kind] ?? {}).map(([target, label]) => {
      const choices = siblings.filter(m => m.kind === target)
      return <fieldset key={target} className="rounded-md border border-slate-200 px-3 pb-2">
        <legend className="px-1 text-blue-900">{label}</legend>
        {!choices.length && <p className="font-normal text-slate-500">No matching records in this aggregate yet.</p>}
        {choices.map(m => <label key={m.id} className="flex items-center gap-2 py-1 font-normal wrap-anywhere">
          <input type="checkbox" name="links" value={m.id} defaultChecked={model?.links?.includes(m.id)} />
          {m.name}
        </label>)}
      </fieldset>
    })}
  </div>
}
