import { Link } from 'react-router'
import PageHeader from './PageHeader'

function NotFound() {
  return (
    <main className="h-screen overflow-hidden bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8 sm:py-10">
      <div className="mx-auto h-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)]">
        <div className="flex h-full min-h-0 flex-col lg:flex-row">
          <PageHeader />
          <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-y-auto px-6 py-16 sm:px-10">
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
          </div>
        </div>
      </div>
    </main>
  )
}

export default NotFound
