import { AlertCircle, AlertTriangle, Lightbulb } from 'lucide-react'
import { labels } from './types'
import type { Finding, Model } from './types'

export type Actions = { go: (model: Model) => void; edit?: (model: Model) => void }

const badges = {
  Error: [AlertCircle, 'text-red-800'],
  Warning: [AlertTriangle, 'text-amber-800'],
  Suggestion: [Lightbulb, 'text-blue-800'],
} as const

export default function ValidationResults({ findings, go, edit }: Actions & { findings: Finding[] }) {
  return <ul className="divide-y divide-slate-200">
    {findings.map(({ severity, model, path, message, correction }, index) => {
      const [Icon, color] = badges[severity]
      return <li key={model.id + '-' + index} className="flex flex-wrap items-center gap-4 py-4">
        <div className="min-w-0 flex-auto basis-80 wrap-anywhere">
          <p className="text-xs text-slate-600">{path}</p>
          <h3 className="my-1 flex flex-wrap items-center gap-2 font-semibold">
            <span className={'inline-flex items-center gap-1 text-xs ' + color}><Icon size={15} />{severity}</span>
            {labels[model.kind]} · {model.name}
          </h3>
          <p className="text-sm">{message} <span className="text-slate-600">{correction}</span></p>
        </div>
        <div className="flex items-center gap-3 text-sm font-medium text-blue-800">
          <button className="hover:underline" onClick={() => go(model)}>Go to item</button>
          {edit && <button className="rounded-md bg-blue-100 px-3 py-2 hover:bg-blue-200" onClick={() => edit(model)}>Edit</button>}
        </div>
      </li>
    })}
  </ul>
}
