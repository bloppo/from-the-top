import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { DoubleSide, FrontSide, Quaternion, Vector3 } from 'three'
import type { Display, Panel, Sculpture } from './types'

export type SceneProps = { model: Sculpture, display: Display, selected: string, select: (id: string) => void }

function PanelLabel({ panel, center }: { panel: Panel, center: Vector3 }) {
  const { gl, invalidate } = useThree()
  const element = useRef<HTMLSpanElement | null>(null)
  const projected = useMemo(() => new Vector3(), [])
  const normal = useMemo(() => new Vector3(...panel.normal), [panel])
  useLayoutEffect(() => {
    const label = document.createElement('span')
    element.current = label
    label.textContent = panel.id
    label.className = 'absolute left-0 top-0 pointer-events-none select-none rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-xs text-white'
    gl.domElement.parentElement?.appendChild(label)
    invalidate()
    return () => {
      label.remove()
      element.current = null
    }
  }, [gl, invalidate, panel.id])
  useFrame(({ camera }) => {
    const label = element.current
    if (!label) return
    projected.copy(center).project(camera)
    label.hidden = normal.dot(camera.position) <= normal.dot(center) || Math.abs(projected.z) > 1
    label.style.left = (1 + projected.x) * 50 + '%'
    label.style.top = (1 - projected.y) * 50 + '%'
    label.style.transform = 'translate(-50%, -50%)'
  })
  return null
}

export default function SculptureMesh({ model, selected, select, display }: SceneProps) {
  // Keep GPU coordinates near unit scale even for large physical dimensions.
  const isolatedId = display.isolated ? selected : ''
  const { polygons, segments } = useMemo(() => {
    const radius = Math.hypot(...model.vertices[0].position)
    const points = model.vertices.map(v => new Vector3(...v.position).divideScalar(radius))
    const position = (v: typeof model.vertices[number]) => points[model.vertices.indexOf(v)]
    const gap = display.separation / 100
    const polygons = model.panels.filter(p => !isolatedId || p.id === isolatedId).map(panel => {
      const original = panel.vertices.map(position)
      const center = original.reduce((sum,v) => sum.add(v), new Vector3()).divideScalar(original.length)
      const offset = isolatedId ? center.clone().negate() : new Vector3(...panel.normal).multiplyScalar(gap)
      const extent = original[0].clone().add(offset).length()
      const vertices = original.map(v => v.clone().add(offset).divideScalar(extent))
      center.add(offset).divideScalar(extent)
      // Fan triangles share one pick target. Only physical perimeter edges are drawn.
      const triangles = vertices.slice(2).flatMap((v,i) => [vertices[0],vertices[i+1],v])
      return { panel, center, vertices, positions: new Float32Array(triangles.flatMap(v => v.toArray())) }
    })
    const segments = polygons.flatMap(({ panel, vertices }) => panel.boundary.flatMap(({ edge, reversed }, i) => {
      if (!isolatedId && !gap && reversed) return []
      const start = vertices[i]
      const end = vertices[(i+1)%vertices.length]
      const axis = end.clone().sub(start)
      return [{ edge, key: panel.id + edge.id, center: start.clone().lerp(end, 0.5), length: axis.length(),
        rotation: new Quaternion().setFromUnitVectors(new Vector3(0,1,0), axis.normalize()) }]
    }))
    return { polygons, segments }
  }, [model, display.separation, isolatedId])

  function pick(event: ThreeEvent<MouseEvent>, id: string) {
    event.stopPropagation()
    if (event.delta < 5 && event.button === 0) select(id)
  }

  return <>
    {polygons.map(({ panel, positions, center }) => <group key={panel.id}>
      {(display.surfaces || selected === panel.id) && <mesh onClick={e => pick(e, panel.id)}>
        <bufferGeometry onUpdate={geometry => geometry.computeVertexNormals()}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]}/>
        </bufferGeometry>
        <meshStandardMaterial side={isolatedId || display.separation ? DoubleSide : FrontSide}
          color={selected === panel.id ? '#fbbf24' : '#8bc9fc'} flatShading />
      </mesh>}
      {display.labels && <PanelLabel panel={panel} center={center}/>}
    </group>)}
    {segments.map(({edge,key,center,length,rotation}) => {
      const active = edge.id === selected
      if (!display.edges && !active) return null
      const width = active ? 0.019 : 0.007
      return <group key={key} position={center} quaternion={rotation}>
        <mesh onClick={e => pick(e, edge.id)}>
          <cylinderGeometry args={[width,width,length,10]}/>
          <meshBasicMaterial color={active ? '#ff6900' : display.surfaces ? '#163968' : '#93c5fd'}/>
        </mesh>
        <mesh onClick={e => pick(e, edge.id)}>
          <cylinderGeometry args={[0.024,0.024,length,8]}/>
          <meshBasicMaterial visible={false}/>
        </mesh>
      </group>
    })}
  </>
}
