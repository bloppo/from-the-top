import { Link } from 'react-router'
import { useAuth } from './auth'
import { firstPage } from './permissions'
import { PageHeading } from './PageShell'

export default function NotFound() {
  const { permissions } = useAuth()
  const fallback = firstPage(permissions)
  return (
    <>
      <PageHeading title="Not Found" description="The requested page could not be found." />
      <section className="page-card mt-7">
        <h2 className="mb-4 text-xl font-semibold">Error 404</h2>
        {fallback && <Link to={fallback.path} className="action-primary">Go to {fallback.label}</Link>}
      </section>
    </>
  )
}
