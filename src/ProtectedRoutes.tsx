import { Navigate, useLocation } from 'react-router'
import PageShell from './PageShell'
import { useAuth } from './auth'

function ProtectedRoutes() {
  const { authenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="grid min-h-dvh place-items-center bg-slate-50 text-sm text-slate-600">
        Checking session…
      </main>
    )
  }

  if (!authenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search + location.hash }}
      />
    )
  }

  return <PageShell />
}

export default ProtectedRoutes
