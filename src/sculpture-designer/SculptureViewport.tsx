import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { ErrorBoundary } from 'react-error-boundary'
import { Vector3 } from 'three'
import { Maximize, RotateCcw } from 'lucide-react'
import SculptureMesh, { type SceneProps } from './SculptureMesh'

function Camera({ request, isolated }: { request: { reset: boolean }, isolated?: number[] }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const direction = isolated ? new Vector3().fromArray(isolated) :
      request.reset ? new Vector3(2,1.3,4) : camera.position.clone().sub(orbit.target)
    const halfAngle = Math.atan(Math.tan(Math.PI / 8) * Math.min(1, size.width / size.height))
    orbit.target.set(0,0,0)
    camera.position.copy(direction.normalize().multiplyScalar(1.18 / Math.sin(halfAngle)))
    orbit.update()
    invalidate()
  }, [request, camera, size.width, size.height, invalidate, isolated])
  return <OrbitControls ref={controls} enablePan enableDamping={false} minDistance={1.2} maxDistance={50}/>
}

const fallback = <p role="alert" className="p-6">3D view unavailable. Check WebGL support or use the inspector to explore measurements.</p>

export default function SculptureViewport(props: SceneProps & { generation: number }) {
  const [request, frame] = useState({ reset: true })
  const button = 'flex items-center gap-1.5 rounded-md bg-slate-700 px-3 py-2 hover:bg-slate-600'
  return <section tabIndex={0} aria-label="Sculpture viewport"
    className="relative isolate flex min-h-[26rem] min-w-0 flex-col overflow-hidden rounded-xl bg-slate-900 text-blue-50"
    onPointerDown={e => e.currentTarget.focus({ preventScroll: true })}>
    <div className="flex flex-wrap justify-end gap-2 p-3 text-xs">
      <button className={button} onClick={() => frame({reset:false})}><Maximize size={14}/>Fit view</button>
      <button className={button} onClick={() => frame({reset:true})}><RotateCcw size={14}/>Reset camera</button>
    </div>
    <div className="min-h-0 flex-1">
      <ErrorBoundary fallback={fallback}>
        <Canvas camera={{ position: [2,1.3,4], fov: 45 }} frameloop="demand" fallback={fallback}
          onPointerMissed={event => { if (event.button === 0) props.select('') }}>
          <ambientLight intensity={0.85}/>
          <directionalLight position={[4,6,5]} intensity={2.2}/>
          <directionalLight position={[-4,1,-3]} intensity={1.2}/>
          <Camera key={props.generation} request={request} isolated={props.display.isolated
            ? props.model.panels.find(p => p.id === props.selected)?.normal : undefined}/>
          <SculptureMesh {...props}/>
        </Canvas>
        {props.model.panels.length > 100 && props.display.labels && !props.display.isolated &&
          <p className="pointer-events-none absolute left-3 top-14 rounded bg-slate-900/80 px-2 py-1 text-xs">
            Dense mesh · select a panel to see its ID
          </p>}
      </ErrorBoundary>
    </div>
    <p className="px-2 py-3 text-center text-xs text-slate-300">Drag to rotate · Scroll to zoom · Right-drag to pan · Esc to clear</p>
  </section>
}
