import { resolveOptions } from './backendGenerator'
import type { GenerationOptions as Options } from './types'

const labels: Record<keyof Options, string> = {
  frontend: 'React frontend', tailwind: 'Tailwind styling', frontendTests: 'Frontend tests',
  behaviors: 'Commands and behaviors', api: 'Express REST API', repositories: 'Neo4j repositories',
  migrations: 'Database migrations', configuration: 'Backend configuration', tests: 'Backend tests',
}

export default function GenerationOptions({ options, change }: { options: Options; change: (value: Options) => void }) {
  function toggle(key: keyof Options, enabled: boolean) {
    const next = { ...options, [key]: enabled }
    if (!enabled) {
      if (!next.configuration) next.migrations = false
      if (!next.migrations) next.repositories = false
      if (!next.repositories) next.api = false
      if (!next.api) {
        next.tests = false
        next.frontend = false
      }
      if (!next.frontend) {
        next.tailwind = false
        next.frontendTests = false
      }
    }
    change(resolveOptions(next))
  }
  return <fieldset className="rounded-lg border border-slate-200 px-4 py-3 text-sm">
    <legend className="px-1 font-semibold">Include in download</legend>
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <label><input type="checkbox" checked disabled /> Domain classes</label>
      {(Object.keys(labels) as (keyof Options)[]).map(key => <label key={key}>
        <input type="checkbox" checked={options[key]} onChange={e => toggle(key, e.target.checked)} /> {labels[key]}
      </label>)}
    </div>
    <p className="mt-2 text-xs text-slate-600">Selecting a feature includes its prerequisites. Clearing one removes dependent features.</p>
  </fieldset>
}
