import { useEffect, useRef } from 'react'
import type { AssemblyStep } from './types'

export default function AssemblyTimeline({steps,index,jump}:{steps:AssemblyStep[],index:number,jump:(i:number)=>void}) {
  const start = Math.max(0,index-12)
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const button = active.current
    const list = button?.parentElement
    if (button && list && (button.offsetTop<list.scrollTop ||
      button.offsetTop+button.offsetHeight>list.scrollTop+list.clientHeight)) {
      list.scrollTop = button.offsetTop-list.clientHeight/2
    }
  },[index])
  return <nav aria-label="Assembly timeline" className="relative min-h-0 space-y-1 overflow-auto">
    {start>0 && <button onClick={() => jump(start-1)}>Earlier steps…</button>}
    {steps.slice(start,index+26).map((step,n) => {
      const i = start+n
      return <button key={i} aria-current={i===index ? 'step' : undefined} onClick={() => jump(i)}
        ref={i===index ? active : undefined}
        className={'block w-full rounded-md px-2 py-1.5 text-left '+(i===index ? 'bg-blue-800 text-white' :
          i<index ? 'bg-blue-50 text-blue-900' : 'text-slate-600 hover:bg-slate-100')}>
        {i<index ? '✓ ' : ''}{i+1} · {step.title}
      </button>
    })}
    {index+26<steps.length && <button onClick={() => jump(index+26)}>Later steps…</button>}
  </nav>
}
