import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './auth'

function ProtectedRoutes() {
  const { authenticated } = useAuth()
  const location = useLocation()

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
