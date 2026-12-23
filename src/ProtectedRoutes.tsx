import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { canAccess, firstPage, type Page } from './permissions'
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

export function PermissionRoute({ page, children }: { page: Page; children: ReactNode }) {
  const { permissions } = useAuth()
  if (canAccess(page, permissions)) return children

  const fallback = firstPage(permissions)
  return (
    <section role="alert" className="page-card">
      <h1 className="text-3xl font-semibold tracking-tight">Access Denied</h1>
      <p className="mt-2 text-sm text-slate-600">
        {fallback
          ? `You do not have permission to view ${page.label}.`
          : 'Your account has no assigned pages. Contact an administrator or log out.'}
      </p>
      {fallback && (
        <Link to={fallback.path} className="action-primary mt-5">Go to {fallback.label}</Link>
      )}
    </section>
  )
}
