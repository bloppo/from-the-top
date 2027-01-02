import { Pause, Play, SkipBack, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Playback } from './useAssemblyPlayback'

export default function AssemblyPlaybackControls({player,count}:{player:Playback,count:number}) {
  const {index,jump,reset,toggle,playing,speed,setSpeed} = player
  const button = 'rounded-md bg-blue-100 p-2 text-blue-900 disabled:opacity-40'
  return <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
    <button className={button} aria-label="Restart sequence" onClick={reset}><SkipBack size={16}/></button>
    <button className={button} aria-label="Previous step" disabled={!index} onClick={() => jump(index-1)}><ChevronLeft size={16}/></button>
    <button className="rounded-md bg-blue-800 p-2 text-white" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
      {playing ? <Pause size={16}/> : <Play size={16}/>}
    </button>
    <button className={button} aria-label="Next step" disabled={index===count-1} onClick={() => jump(index+1)}><ChevronRight size={16}/></button>
    <input type="range" className="min-w-20 flex-1 accent-blue-800" min={1} max={count} value={index+1}
      aria-label="Assembly step" onChange={e => jump(Number(e.target.value)-1)}/>
    <span>{index+1} / {count}</span>
    <select className="rounded border p-1" aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
      {[.5,1,2,4].map(v => <option key={v} value={v}>{v}×</option>)}
    </select>
  </div>
}
