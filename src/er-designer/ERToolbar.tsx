import { arrange } from './erLayout'
import { exportModels } from './modelExport'
import { button, designerViews, type Actions, type DesignerView, type Model } from './types'

type Props = {
  models: Model[], duplicate: () => void, plan?: () => void, deployments?: () => void
  model: Model, actions: Actions, deleteModel: () => void, inspect: (preview: boolean) => void,
  compare: () => void, history: () => void, view: DesignerView, show: (view: DesignerView) => void
}

export default function ERToolbar({ model, models, duplicate, actions, deleteModel, inspect, compare, history, view, show, plan, deployments }: Props) {
  return <>
    <div className="flex flex-wrap gap-1 rounded-lg bg-blue-50 p-1">
      {designerViews.map(label =>
        <button key={label} aria-pressed={view === label} onClick={() => show(label)}
          className="rounded-md px-2 py-1 text-sm font-medium text-blue-900 hover:bg-blue-100 aria-pressed:bg-blue-800 aria-pressed:text-white">{label}</button>)}
    </div>
    <button className={button} onClick={() => inspect(false)}>Validate</button>
    <button className={button} onClick={compare}>Compare</button>
    {plan && <button className={button} onClick={plan}>Plan deployment</button>}
    {deployments && <button className={button} onClick={deployments}>Deployment History</button>}
    <button className={button} onClick={history}>History</button>
    <button className={button} onClick={() => exportModels(model)}>Export Model</button>
    <button className={button} onClick={() => exportModels(models)}>Export All</button>
    {actions.create && <button className={button} onClick={duplicate}>Duplicate</button>}
    <button className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-800" onClick={() => inspect(true)}>Generate SQL</button>
    {actions.update && <button className={button} onClick={() => actions.edit({ kind: 'model', rename: true })}>Rename</button>}
    {actions.create && <>
      <button className={button} onClick={() => actions.edit({ kind: 'table' })}>+ Table</button>
      <button className={button} disabled={!model.tables.some(t => t.columns.length)}
        onClick={() => actions.edit({ kind: 'link', link: { id: '', source: '', target: '', cardinality: '1:N' } })}>+ Relationship</button>
    </>}
    {actions.update && <button className={button} disabled={!model.tables.length} onClick={() => actions.save(arrange(model))}>Auto layout</button>}
    {actions.remove && <button className="ml-auto text-sm text-red-700" onClick={deleteModel}>Delete model</button>}
  </>
}
