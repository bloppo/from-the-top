import SculptureViewport from './SculptureViewport'
import RibMesh from './RibMesh'
import type { RibView } from './RibControls'
import type { Rib, Sculpture } from './types'

type Props = {model:Sculpture,view:RibView,items:Rib[],selected?:string,labels:boolean,select:(id:string) => void}
export default function RibViewport({model,view,items,selected,labels,select}:Props) {
  const separation = view.exploded && !view.isolated ? 35 : 0
  return <SculptureViewport model={model} generation={0} selected="" translucent={view.transparent}
    hideShell={view.isolated || !view.shell} select={id => {
      const rib = items.find(r => r.panels.includes(id))
      if (rib) select(rib.id)
    }} display={{surfaces:true,edges:true,labels:false,isolated:false,separation}}>
    <RibMesh {...{model,items,selected,labels,select,separation}} isolated={view.isolated}/>
  </SculptureViewport>
}
