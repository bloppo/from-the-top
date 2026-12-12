import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './auth'

function ProtectedRoutes() {
  const { authenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f6fb] text-slate-600">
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

  return <Outlet />
}

export default ProtectedRoutes
