import type { AssemblyPlan } from './types'

export default function AssemblyStepProperties({plan,index}:{plan:AssemblyPlan,index:number}) {
  const step = plan.steps[index]
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <p className="font-medium text-blue-800">Step {index+1} of {plan.steps.length} · {step.stage}</p>
    <h2 className="text-lg font-semibold">{step.title}</h2>
    {step.warning && <p role="alert" className="rounded bg-red-50 p-2 text-red-900">{step.warning}</p>}
    {step.instructions.map(text => <p key={text}>{text}</p>)}
    {!!step.requires.length && <p className="text-slate-600">Requires {step.requires.join(', ')}</p>}
    {!!plan.warnings.length && <details className="rounded bg-red-50 p-2 text-red-900">
      <summary>{plan.warnings.length} assembly warnings</summary>
      {plan.warnings.map((text,i) => <p key={i}>{text}</p>)}
    </details>}
    <div className="space-y-1 border-t pt-3 text-xs">
      {['Current component','Attachment edge','Assembled','Remaining','Warning'].map((name,i) =>
        <p key={name}><span className="mr-2 inline-block size-3 rounded-sm"
          style={{backgroundColor:['#fbbf24','#22c55e','#93c5fd','#cbd5e1','#ef4444'][i]}}/>{name}</p>)}
    </div>
    <p className="text-xs text-slate-600">Suggested order. Check access, fit and internal supports before closing the shell. Motion paths are illustrative.</p>
  </aside>
}
