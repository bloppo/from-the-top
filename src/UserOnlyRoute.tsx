import { Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from './auth'

function UserOnlyRoute() {
  const { role } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (role !== 'user') {
    function goBack() {
      if (location.key === 'default') {
        navigate('/page2', { replace: true })
      } else {
        navigate(-1)
      }
    }

    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f6fb] px-6 text-slate-950">
        <section
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="access-denied-heading"
          className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-lg"
        >
          <h1 id="access-denied-heading" className="text-2xl font-semibold">
            Access Denied
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            Page 3 is available only to users with the user role.
          </p>
          <button
            type="button"
            onClick={goBack}
            className="mt-6 rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white"
          >
            OK
          </button>
        </section>
      </main>
    )
  }

  return <Outlet />
}

export default UserOnlyRoute
