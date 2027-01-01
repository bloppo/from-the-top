import { useMemo } from 'react'
import SculptureViewport from './SculptureViewport'
import GussetMesh from './GussetMesh'
import type { ViewOptions } from './GussetControls'
import type { Gusset, Sculpture } from './types'

type Props = {model:Sculpture,view:ViewOptions,items:Gusset[],item?:Gusset,labels:boolean,select:(id:string) => void}
export default function GussetViewport({model,view,items,item,labels,select}:Props) {
  const joint = view.isolated ? item?.edge.id : undefined
  const shown = useMemo(() => joint ? items.filter(g => g.edge.id === joint) : items,[items,joint])
  const separation = view.exploded ? 30 : 0
  return <SculptureViewport {...{model,joint}} generation={0} selected={item?.edge.id ?? ''} translucent={view.transparent}
    select={id => {
      const hit = items.find(g => g.edge.id === id || g.edge.panels.some(p => p.id === id))
      if (hit) select(hit.id)
    }} display={{surfaces:true,edges:true,labels:false,isolated:false,separation}}>
    {view.visible && shown.length > 0 && <GussetMesh items={shown} selected={item?.id ?? ''}
      {...{model,labels,select,separation}}/>}
  </SculptureViewport>
}
