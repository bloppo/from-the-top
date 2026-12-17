import { Link } from 'react-router'
import PageShell from './PageShell'

function NotFound() {
  return (
    <PageShell contentClassName="flex items-center justify-center px-6 py-16 sm:px-10">
            <div className="w-full max-w-xl text-center">
              <p className="text-sm font-semibold tracking-widest text-violet-700">
                404
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                Not Found
              </h1>
              <Link
                to="/"
                className="mt-8 inline-flex rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
              >
                Go home
              </Link>
            </div>
    </PageShell>
  )
}

export default NotFound
