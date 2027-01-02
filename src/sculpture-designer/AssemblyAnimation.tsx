import { memo, useMemo } from 'react'
import { DoubleSide, Quaternion, Vector3 } from 'three'
import { bounds, diameter } from './geometry'
import { motion, approach } from './assemblyMotion'
import RibMesh from './RibMesh'
import GussetMesh from './GussetMesh'
import SculptureViewport from './SculptureViewport'
import type { AssemblyStep, Point, Sculpture } from './types'

const ignore = () => {}
type Project = (p:Point)=>Vector3
type LayerProps = {model:Sculpture,steps:AssemblyStep[],project:Project,tint:string,explode:boolean}

const Layer = memo(function Layer({model,steps,project,tint,explode}:LayerProps) {
  const positions:number[] = [], lines:number[] = []
  const ribs = [], gussets = []
  for (const step of steps) {
    if (step.rib) ribs.push(step.rib)
    if (step.gusset) gussets.push(step.gusset)
    if (!step.panel) continue
    const {normal,vertices} = step.panel
    const shift = new Vector3(...normal).multiplyScalar(explode ? .24 : 0)
    const points = vertices.map(v => project(v.position).add(shift).toArray())
    for (let i=1;i<points.length-1;i++) positions.push(...points[0],...points[i],...points[i+1])
    points.forEach((p,i) => lines.push(...p,...points[(i+1)%points.length]))
  }
  const ghost = tint==='#cbd5e1'
  const props = {model,tint,ghost,spread:explode ? .24 : 0,select:ignore,labels:false,selected:'',separation:0}
  return <>
    {!!positions.length && <>
      <mesh>
        <bufferGeometry key={positions.length} onUpdate={g => g.computeBoundingSphere()}>
          <bufferAttribute attach="attributes-position" args={[new Float32Array(positions),3]}/>
        </bufferGeometry>
        <meshStandardMaterial flatShading side={DoubleSide} color={tint} transparent={ghost} opacity={ghost ? .12 : 1}
          depthWrite={!ghost} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1}/>
      </mesh>
      <lineSegments>
        <bufferGeometry key={lines.length} onUpdate={g => g.computeBoundingSphere()}>
          <bufferAttribute attach="attributes-position" args={[new Float32Array(lines),3]}/>
        </bufferGeometry>
        <lineBasicMaterial color={ghost ? tint : '#1e3a5f'} transparent={ghost} opacity={ghost ? .3 : 1} depthWrite={!ghost}/>
      </lineSegments>
    </>}
    {!!ribs.length && <RibMesh {...props} items={ribs} isolated={false}/>}
    {!!gussets.length && <GussetMesh {...props} items={gussets}/>}
  </>
})

type Props = {model:Sculpture,steps:AssemblyStep[],index:number,progress:number,explode:boolean,remaining:boolean}

export default function AssemblyAnimation({model,steps,index,progress,explode,remaining}:Props) {
  const project = useMemo(() => {
    const center = model.report ? new Vector3(...bounds(model.vertices.map(v => v.position)).center) : new Vector3()
    const radius = model.report ? model.vertices.reduce((r,v) => Math.max(r,new Vector3(...v.position).distanceTo(center)),0) : diameter(model)/2
    return (p:Point) => new Vector3(...p).sub(center).divideScalar(radius)
  },[model])
  const step = steps[index]
  const layers = useMemo(() => {
    const done = steps.slice(0,index)
    return {done:done.filter(s => !s.warning),warnings:done.filter(s => s.warning),
      current:[steps[index]],future:remaining ? steps.slice(index+1) : []}
  },[steps,index,remaining])
  const pose = motion(step,progress)
  const rotation = new Quaternion(), position = new Vector3()
  if (pose.axis) {
    rotation.setFromAxisAngle(new Vector3(...pose.axis),pose.angle)
    const pivot = project(pose.pivot)
    position.copy(pivot).sub(pivot.clone().applyQuaternion(rotation))
  } else position.set(...pose.offset)
  if (explode) position.addScaledVector(new Vector3(...approach(step)),.24)
  const edge = step.connection?.edge
  const highlight = useMemo(() => {
    if (!edge) return
    const a = project(edge.start.position), b = project(edge.end.position)
    const direction = b.clone().sub(a)
    return {center:a.lerp(b,.5),length:direction.length(),
      rotation:new Quaternion().setFromUnitVectors(new Vector3(0,1,0),direction.normalize())}
  },[project,edge])
  const common = {model,project,explode}
  return <SculptureViewport model={model} generation={0} selected="" select={ignore} hideShell
    display={{edges:false,surfaces:true,labels:false,separation:0,isolated:false}}>
    <group scale={explode ? .74 : .9}>
      <Layer {...common} steps={layers.done} tint="#93c5fd"/>
      <Layer {...common} steps={layers.warnings} tint="#ef4444"/>
      <Layer {...common} steps={layers.future} tint="#cbd5e1"/>
      <group position={position} quaternion={rotation}>
        <Layer {...common} explode={false} steps={layers.current} tint={step.warning ? '#ef4444' : '#fbbf24'}/>
      </group>
      {highlight && <mesh position={highlight.center} quaternion={highlight.rotation} renderOrder={5}>
        <cylinderGeometry args={[.018,.018,highlight.length,10]}/>
        <meshBasicMaterial color="#22c55e" depthTest={false} transparent/>
      </mesh>}
    </group>
  </SculptureViewport>
}
