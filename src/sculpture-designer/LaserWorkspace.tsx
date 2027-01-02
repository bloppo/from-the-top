import { useMemo, useState } from 'react'
import LaserControls from './LaserControls'
import LaserProperties from './LaserProperties'
import ToolPathPreview from './ToolPathPreview'
import { toolPaths, type LaserSource } from './toolPaths'
import { defaultLaser } from './laserSettings'
import type { LaserCutSettings } from './types'

export type LaserPreferences = {laser?:LaserCutSettings,setLaser?:(s:LaserCutSettings)=>void}

export default function LaserWorkspace({source,initial=0,laser,setLaser,close}:LaserPreferences & {
  source:LaserSource,initial?:number,close:()=>void
}) {
  const [local,setLocal] = useState(laser ?? defaultLaser)
  const settings = setLaser && laser ? laser : local
  const [index,go] = useState(initial)
  const result = useMemo(() => {
    try {return toolPaths(source,settings)}
    catch (e) {return e instanceof Error ? e.message : 'Unable to prepare toolpaths.'}
  },[source,settings])
  return <div className="grid min-h-0 gap-3 text-sm xl:flex-1 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
    <LaserControls settings={settings} change={setLaser ?? setLocal} sheets={'layout' in source} close={close}/>
    {typeof result==='string' ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{result}</p> :
      <>
        <ToolPathPreview key={index} doc={result[index]} count={result.length} index={index} go={go}/>
        <LaserProperties docs={result} doc={result[index]} settings={settings}/>
      </>}
  </div>
}
