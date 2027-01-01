import { useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Quaternion, Vector3 } from 'three'
import type { Display, Panel, Sculpture } from './types'

export type SceneProps = { model: Sculpture, display: Display, selected: string, select: (id: string) => void }

function PanelLabel({ panel, center }: { panel: Panel, center: Vector3 }) {
  const label = useRef<HTMLSpanElement>(null)
  const normal = useMemo(() => new Vector3(...panel.normal), [panel])
  useFrame(({ camera }) => {
    if (!label.current) return
    const visible = normal.dot(camera.position) > normal.dot(center)
    label.current.style.visibility = visible ? 'visible' : 'hidden'
  })
  return <Html position={center} center zIndexRange={[8, 1]} style={{ pointerEvents: 'none' }}>
    <span ref={label} className="select-none rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-xs text-white">{panel.id}</span>
  </Html>
}

export default function SculptureMesh({ model, selected, select, display }: SceneProps) {
  // Keep GPU coordinates near unit scale even for large physical dimensions.
  const { triangles, segments } = useMemo(() => {
    const radius = Math.hypot(...model.vertices[0].position)
    const points = model.vertices.map(v => new Vector3(...v.position).divideScalar(radius))
    const position = (v: typeof model.vertices[number]) => points[model.vertices.indexOf(v)]
    const triangles = model.panels.map(panel => {
      const vertices = panel.vertices.map(position)
      const center = vertices.reduce((sum,v) => sum.add(v), new Vector3()).divideScalar(3)
      return { panel, center, positions: new Float32Array(vertices.flatMap(v => v.toArray())) }
    })
    const segments = model.edges.map(edge => {
      const start = position(edge.start)
      const end = position(edge.end)
      const axis = end.clone().sub(start)
      return { edge, center: start.clone().lerp(end, 0.5), length: axis.length(),
        rotation: new Quaternion().setFromUnitVectors(new Vector3(0,1,0), axis.normalize()) }
    })
    return { triangles, segments }
  }, [model])

  function pick(event: ThreeEvent<MouseEvent>, id: string) {
    event.stopPropagation()
    if (event.delta < 5 && event.button === 0) select(id)
  }

  return <>
    {triangles.map(({ panel, positions, center }) => <group key={panel.id}>
      {(display.surfaces || selected === panel.id) && <mesh onClick={e => pick(e, panel.id)}>
        <bufferGeometry onUpdate={geometry => geometry.computeVertexNormals()}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]}/>
        </bufferGeometry>
        <meshStandardMaterial color={selected === panel.id ? '#fbbf24' : '#8bc9fc'} flatShading />
      </mesh>}
      {display.labels && <PanelLabel panel={panel} center={center}/>}
    </group>)}
    {segments.map(({edge,center,length,rotation}) => {
      const active = edge.id === selected
      if (!display.edges && !active) return null
      const width = active ? 0.019 : 0.007
      return <group key={edge.id} position={center} quaternion={rotation}>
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
