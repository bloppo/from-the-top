import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { ErrorBoundary } from 'react-error-boundary'
import type { Mesh } from 'three'
import PageHeader from './PageHeader'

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
    <main className="h-screen overflow-hidden bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8 sm:py-10">
      <div className="mx-auto h-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)]">
        <div className="flex h-full min-h-0 flex-col lg:flex-row">
          <PageHeader />
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <section className="px-6 py-10 sm:px-10 sm:py-14 lg:px-16">
              <h1 className="text-4xl font-semibold tracking-[-0.06em] text-slate-950 sm:text-5xl">
                3D cube
              </h1>
              <p id="cube-instructions" className="mt-4 text-base leading-7 text-slate-600">
                Drag to orbit around the cube. Scroll or pinch to zoom.
              </p>
              <div className="mt-8 flex h-80 items-center justify-center overflow-hidden rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-cyan-50 sm:h-[32rem]">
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
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}

export default Page3
