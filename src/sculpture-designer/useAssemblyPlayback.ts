import { useEffect, useState } from 'react'

export function useAssemblyPlayback(count:number) {
  const [speed,setSpeed] = useState(1)
  const [running,setPlaying] = useState(false)
  const [position,setPosition] = useState(0)
  const playing = running && position<count
  const index = Math.min(count-1,Math.floor(position))
  const progress = position-index
  useEffect(() => {
    if (!playing) return
    let last = performance.now(), frame:number
    function advance(now:number) {
      const delta = Math.max(0,Math.min(now-last,100))
      last = now
      setPosition(p => Math.min(count,p+delta*speed/2400))
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  },[playing,count,speed])
  function jump(target:number) {
    setPlaying(false)
    // A paused step shows its fitted pose. Leave a short hold before advancing.
    setPosition(Math.max(0,Math.min(count-1,target))+.75)
  }
  function toggle() {
    if (position>=count) setPosition(0)
    setPlaying(!playing)
  }
  function reset() {
    setPlaying(false)
    setPosition(0)
  }
  return {index,progress:Math.min(1,progress/.75),playing,speed,setSpeed,jump,toggle,reset}
}

export type Playback = ReturnType<typeof useAssemblyPlayback>
