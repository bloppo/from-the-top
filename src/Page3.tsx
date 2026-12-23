import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { ErrorBoundary } from 'react-error-boundary'
import type { Mesh } from 'three'
import { PageHeading } from './PageShell'

function SceneErrorFallback() {
  return (
    <p role="alert" className="p-6 text-center text-sm text-slate-700">
      The 3D scene could not be displayed. Check that your browser and device
      support WebGL.
    </p>
  )
}

function RotatingCube() {
  const cube = useRef<Mesh>(null)

  useFrame((_, delta) => {
    if (cube.current) {
      cube.current.rotation.x += delta * 0.3
      cube.current.rotation.y += delta * 0.45
    }
  })

  return (
    <mesh ref={cube}>
      <boxGeometry args={[2, 2, 2]} />
      <meshStandardMaterial color="#7c3aed" roughness={0.35} metalness={0.1} />
    </mesh>
  )
}

function Page3() {
  return (
    <>
      <PageHeading
        title="3D cube"
        description={<span id="cube-instructions">Drag to orbit around the cube. Scroll or pinch to zoom.</span>}
      />
      <div className="page-card mt-7 flex h-80 items-center justify-center overflow-hidden sm:h-[32rem]">
        <ErrorBoundary
          FallbackComponent={SceneErrorFallback}
          onError={(error, info) => {
            console.error('Unable to render the 3D scene:', error, info)
          }}
        >
          <Canvas
            aria-label="A rotating purple 3D cube"
            aria-describedby="cube-instructions"
            camera={{ position: [4, 3, 5], fov: 45 }}
            fallback={
              <p role="alert" className="p-6 text-center text-sm text-slate-700">
                Your browser does not support the canvas element.
              </p>
            }
          >
            <ambientLight intensity={1.2} />
            <directionalLight position={[4, 5, 6]} intensity={3} />
            <RotatingCube />
            <OrbitControls enablePan={false} minDistance={3} maxDistance={12} />
          </Canvas>
        </ErrorBoundary>
      </div>
    </>
  )
}

export default Page3
