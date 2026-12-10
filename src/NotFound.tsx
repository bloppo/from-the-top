import { Link } from 'react-router'
import { useAuth } from './auth'

function NotFound() {
  const { logout } = useAuth()

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8">
      <div className="w-full max-w-xl rounded-[2rem] border border-slate-200/80 bg-white px-6 py-16 text-center shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)] sm:px-10">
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
        <button
          type="button"
          onClick={logout}
          className="ml-3 mt-8 inline-flex rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        >
          Log out
        </button>
      </div>
    </main>
  )
}

export default NotFound
