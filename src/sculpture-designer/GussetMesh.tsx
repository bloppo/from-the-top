import { useMemo } from 'react'
import { Color, DoubleSide, Vector3 } from 'three'
import { bounds, diameter } from './geometry'
import { PanelLabel } from './SculptureMesh'
import type { Gusset, Sculpture } from './types'

type Props = {model:Sculpture,items:Gusset[],selected:string,labels:boolean,select:(id:string) => void,separation:number}

export default function GussetMesh({model,items,selected,labels,select,separation,tint,spread=0,ghost=false}:
  Props & {tint?:string,spread?:number,ghost?:boolean}) {
  const data = useMemo(() => {
    const origin = model.report ? new Vector3(...bounds(model.vertices.map(v => v.position)).center) : new Vector3()
    const radius = model.report ? model.vertices.reduce((r,v) => Math.max(r,new Vector3(...v.position).distanceTo(origin)),0) : diameter(model)/2
    const positions:number[] = [], colors:number[] = [], ids:string[] = []
    const tags:{id:string,center:Vector3}[] = []
    for (const g of items) {
      const shift = new Vector3(...g.edge.panels[0].normal).multiplyScalar(-spread)
      const vertices = g.points.map(p => new Vector3(...p).sub(origin).divideScalar(radius*(1+separation/100)).add(shift))
      const n = vertices.length/2
      const color = new Color(tint ?? (g.error ? '#ef4444' : g.warning ? '#fb923c' : g.id === selected ? '#facc15' : '#22c55e'))
      const triangle = (a:number,b:number,c:number) => {
        ids.push(g.id)
        for (const v of [vertices[a],vertices[b],vertices[c]]) {
          positions.push(v.x,v.y,v.z)
          colors.push(color.r,color.g,color.b)
        }
      }
      for (let i=1;i<n-1;i++) {
        triangle(0,i,i+1)
        triangle(n,n+i+1,n+i)
      }
      for (let i=0;i<n;i++) {
        const j = (i+1)%n
        triangle(i,j,j+n)
        triangle(i,j+n,i+n)
      }
      if (labels && (items.length <= 60 || g.id === selected)) {
        tags.push({id:g.id,center:vertices.reduce((sum,v) => sum.add(v),new Vector3()).divideScalar(vertices.length)})
      }
    }
    return {positions:new Float32Array(positions),colors:new Float32Array(colors),ids,tags}
  },[model,items,selected,labels,separation,tint,spread])
  return <>
    <mesh onClick={e => {
      e.stopPropagation()
      if (e.delta < 5 && e.button === 0) select(data.ids[e.faceIndex!])
    }}>
      <bufferGeometry onUpdate={g => g.computeBoundingSphere()}>
        <bufferAttribute attach="attributes-position" args={[data.positions,3]}/>
        <bufferAttribute attach="attributes-color" args={[data.colors,3]}/>
      </bufferGeometry>
      <meshBasicMaterial side={DoubleSide} vertexColors transparent={ghost} opacity={ghost ? .2 : 1} depthWrite={!ghost}/>
    </mesh>
    {data.tags.map(tag => <PanelLabel key={tag.id} panel={tag} center={tag.center}/>)}
  </>
}
