import { relations } from './types'
import type { Model } from './types'

type Props = { selected: Model; models: Model[]; select: (model: Model) => void }

export default function RelationshipPanel({ selected, models, select }: Props) {
  const links = models.filter(m => selected.links?.includes(m.id) || m.links?.includes(selected.id))
  if (!links.length) return null
  return <section className="space-y-2 rounded-lg bg-blue-50 p-3">
    <h3 className="text-sm font-semibold">Relationships</h3>
    {links.map(item => {
      const [source, target] = selected.links?.includes(item.id) ? [selected, item] : [item, selected]
      return <div key={item.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span>{source === selected ? relations[source.kind]?.[target.kind] : selected.kind === 'context' ? 'Required by' : 'Referenced by'}</span>
        <button className="font-medium text-blue-800 hover:underline" onClick={() => select(item)}>{item.name}</button>
      </div>
    })}
  </section>
}
