import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, DoubleSide, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { bounds, diameter } from './geometry'
import { foldColors } from './assemblyGraph'
import SculptureViewport from './SculptureViewport'
import type { AssemblyGraph, Sculpture } from './types'

type Props = { model:Sculpture, graph:AssemblyGraph, selected:string, select:(id:string) => void, surfaces:boolean, colors:boolean }

function AssemblyOverlay({model,graph,selected,select,colors}:Props) {
  const lines = useRef<InstancedMesh>(null)
  const points = useMemo(() => {
    const origin = model.report ? new Vector3(...bounds(model.vertices.map(v => v.position)).center) : new Vector3()
    const radius = model.report ? model.vertices.reduce((r,v) =>
      Math.max(r,new Vector3(...v.position).distanceTo(origin)),0) : diameter(model)/2
    return new Map(model.vertices.map(v => [v,new Vector3(...v.position).sub(origin).divideScalar(radius)]))
  },[model])
  useLayoutEffect(() => {
    const mesh = lines.current!
    const up = new Vector3(0,1,0), matrix = new Matrix4(), rotation = new Quaternion()
    const center = new Vector3(), direction = new Vector3(), scale = new Vector3()
    graph.connections.forEach(({edge,kind},i) => {
      const a = points.get(edge.start)!, b = points.get(edge.end)!
      const length = direction.subVectors(b,a).length()
      const active = edge.id === selected
      const width = Math.min(1,length*3)*(active ? 0.028 : 0.011)
      mesh.setMatrixAt(i,matrix.compose(center.lerpVectors(a,b,0.5),
        rotation.setFromUnitVectors(up,direction.normalize()),scale.set(width,length,width)))
      mesh.setColorAt(i,new Color(active ? '#facc15' : colors ? foldColors[kind] : '#64748b'))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  },[graph,points,selected,colors])
  return <>
    <instancedMesh ref={lines} args={[undefined,undefined,graph.connections.length]} onClick={event => {
      event.stopPropagation()
      if (event.delta < 5 && event.button === 0) select(graph.connections[event.instanceId!].edge.id)
    }}>
      <cylinderGeometry args={[1,1,1,8]}/>
      <meshBasicMaterial/>
    </instancedMesh>
    {graph.byEdge.get(selected)?.edge.panels.map((panel,i) => {
      const vertices = panel.vertices
      const positions = new Float32Array(vertices.slice(2).flatMap((v,j) =>
        [vertices[0],vertices[j+1],v].flatMap(vertex => points.get(vertex)!.toArray())))
      return <mesh key={panel.id}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry>
        <meshBasicMaterial color={i ? '#5eead4' : '#fcd34d'} side={DoubleSide} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1}/>
      </mesh>
    })}
  </>
}

export default function AssemblyViewport(props:Props) {
  return <SculptureViewport model={props.model} generation={0} selected={props.selected.startsWith('P') ? props.selected : ''}
    select={props.select} display={{surfaces:props.surfaces,edges:false,labels:false,separation:0,isolated:false}}>
    <AssemblyOverlay {...props}/>
  </SculptureViewport>
}
