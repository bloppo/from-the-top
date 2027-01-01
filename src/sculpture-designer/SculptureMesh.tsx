import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Color, DoubleSide, FrontSide, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { bounds, diameter } from './geometry'
import type { Display, Panel, Sculpture } from './types'

export type SceneProps = { hideShell?:boolean, translucent?:boolean, joint?:string, model: Sculpture, display: Display, selected: string, select: (id: string) => void }

export function PanelLabel({ panel, center }: { panel: Pick<Panel,'id'> & Partial<Pick<Panel,'normal'>>, center: Vector3 }) {
  const { gl, invalidate } = useThree()
  const element = useRef<HTMLSpanElement | null>(null)
  const projected = useMemo(() => new Vector3(), [])
  const normal = useMemo(() => panel.normal && new Vector3(...panel.normal), [panel])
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
    label.hidden = (!!normal && normal.dot(camera.position) <= normal.dot(center)) || Math.abs(projected.z) > 1
    label.style.left = (1 + projected.x) * 50 + '%'
    label.style.top = (1 - projected.y) * 50 + '%'
    label.style.transform = 'translate(-50%, -50%)'
  })
  return null
}

export default function SculptureMesh({ model, selected, select, display, translucent, joint }: SceneProps) {
  // Keep GPU coordinates near unit scale even for large physical dimensions.
  const isolatedId = display.isolated ? selected : ''
  const { polygons, segments } = useMemo(() => {
    const origin = model.report ? new Vector3(...bounds(model.vertices.map(v => v.position)).center) : new Vector3()
    const radius = model.report ? model.vertices.reduce((r,v) =>
      Math.max(r,new Vector3(...v.position).distanceTo(origin)),0) : diameter(model) / 2
    const points = new Map(model.vertices.map(v => [v, new Vector3(...v.position).sub(origin).divideScalar(radius)]))
    const gap = display.separation / 100
    const polygons = model.panels.filter(p => joint ? p.boundary.some(b => b.edge.id === joint) : !isolatedId || p.id === isolatedId).map(panel => {
      const original = panel.vertices.map(v => points.get(v)!)
      const center = original.reduce((sum,v) => sum.add(v), new Vector3()).divideScalar(original.length)
      const offset = isolatedId ? center.clone().negate() : new Vector3(...panel.normal).multiplyScalar(gap)
      // Shared vertices must use the same scale even on subdivided flat panels.
      const extent = isolatedId ? Math.max(...original.map(v => v.distanceTo(center))) : 1 + gap
      const vertices = original.map(v => v.clone().add(offset).divideScalar(extent))
      center.add(offset).divideScalar(extent)
      // Fan triangles share one pick target. Only physical perimeter edges are drawn.
      const triangles = vertices.slice(2).flatMap((v,i) => [vertices[0],vertices[i+1],v])
      return { panel, center, vertices, positions: new Float32Array(triangles.flatMap(v => v.toArray())) }
    })
    const segments = polygons.flatMap(({ panel, vertices }) => panel.boundary.flatMap(({ edge, reversed }, i) => {
      if (!joint && !isolatedId && !gap && reversed) return []
      const start = vertices[i]
      const end = vertices[(i+1)%vertices.length]
      const axis = end.clone().sub(start)
      return [{ edge, center: start.clone().lerp(end, 0.5), length: axis.length(),
        rotation: new Quaternion().setFromUnitVectors(new Vector3(0,1,0), axis.normalize()) }]
    }))
    return { polygons, segments }
  }, [model, display.separation, isolatedId, joint])

  // Batch surface triangles and map hits back to physical panels.
  const surface = useMemo(() => {
    const positions: number[] = []
    const colors: number[] = []
    const ids: string[] = []
    for (const polygon of polygons) {
      const active = polygon.panel.id === selected
      if (!display.surfaces && !active) continue
      positions.push(...polygon.positions)
      const color = new Color(active ? '#fbbf24' : '#8bc9fc')
      for (let i=0; i<polygon.positions.length; i+=9) {
        ids.push(polygon.panel.id)
        for (let j=0; j<3; j++) colors.push(color.r,color.g,color.b)
      }
    }
    return { positions: new Float32Array(positions), colors: new Float32Array(colors), ids }
  }, [display.surfaces, polygons, selected])

  const visible = useMemo(() => display.edges ? segments : segments.filter(s => s.edge.id === selected),
    [display.edges, segments, selected])
  const lines = useRef<InstancedMesh>(null)
  const targets = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const rendered = lines.current
    const hits = targets.current
    if (!rendered || !hits) return
    const matrix = new Matrix4()
    const size = new Vector3()
    visible.forEach(({ edge, center, rotation, length }, i) => {
      const active = edge.id === selected
      const width = Math.min(1, length * 2.5) * (active ? 0.019 : 0.007)
      const target = Math.min(0.024, length * 0.075)
      rendered.setMatrixAt(i, matrix.compose(center,rotation,size.set(width,length,width)))
      rendered.setColorAt(i, new Color(active ? '#ff6900' : display.surfaces ? '#163968' : '#93c5fd'))
      hits.setMatrixAt(i, matrix.compose(center,rotation,size.set(target,length,target)))
    })
    for (const mesh of [rendered,hits]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [visible, selected, display.surfaces])

  function pick(event: ThreeEvent<MouseEvent>, id: string) {
    event.stopPropagation()
    if (event.delta < 5 && event.button === 0) select(id)
  }

  return <>
    {surface.ids.length > 0 && <mesh onClick={translucent ? undefined : e => pick(e, surface.ids[e.faceIndex!])}>
      <bufferGeometry onUpdate={geometry => {
        geometry.computeVertexNormals()
        geometry.computeBoundingSphere()
      }}>
        <bufferAttribute attach="attributes-position" args={[surface.positions, 3]}/>
        <bufferAttribute attach="attributes-color" args={[surface.colors, 3]}/>
      </bufferGeometry>
      <meshStandardMaterial side={model.report || isolatedId || display.separation ? DoubleSide : FrontSide}
        vertexColors flatShading transparent={!!translucent} opacity={translucent ? 0.22 : 1} depthWrite={!translucent}/>
    </mesh>}
    {display.labels && polygons.map(({ panel, center }) =>
      (polygons.length <= 100 || panel.id === selected) &&
      <PanelLabel key={panel.id} panel={panel} center={center}/>)}
    {visible.length > 0 && <>
      <instancedMesh ref={lines} args={[undefined,undefined,visible.length]}>
        <cylinderGeometry args={[1,1,1,8]}/>
        <meshBasicMaterial/>
      </instancedMesh>
      <instancedMesh ref={targets} args={[undefined,undefined,visible.length]}
        onClick={e => pick(e, visible[e.instanceId!].edge.id)}>
        <cylinderGeometry args={[1,1,1,8]}/>
        <meshBasicMaterial visible={false}/>
      </instancedMesh>
    </>}
  </>
}
