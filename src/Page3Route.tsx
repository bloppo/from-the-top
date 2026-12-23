import { lazy, Suspense } from 'react'

const Page3 = lazy(() => import('./Page3.tsx'))

function Page3Route() {
  return (
    <Suspense fallback={<p role="status" className="page-card text-sm text-slate-600">Loading 3D scene...</p>}>
      <Page3 />
    </Suspense>
  )
}

export default Page3Route
