import { Link } from 'react-router'
import { PageHeading } from './PageShell'

export default function NotFound() {
  return (
    <>
      <PageHeading title="Not Found" description="The requested page could not be found." />
      <section className="page-card mt-7">
        <h2 className="mb-4 text-xl font-semibold">Error 404</h2>
        <Link to="/" className="action-primary">Go home</Link>
      </section>
    </>
  )
}
