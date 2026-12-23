import { Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from './auth'

function UserOnlyRoute() {
  const { role } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (role !== 'user') {
    function goBack() {
      if (location.key === 'default') {
        void navigate('/page2', { replace: true })
      } else {
        void navigate(-1)
      }
    }

    return (
      <section role="alertdialog" aria-labelledby="access-denied-heading" aria-describedby="access-denied-message">
        <h1 id="access-denied-heading" className="text-3xl font-semibold tracking-tight">
          Access Denied
        </h1>
        <div className="page-card mt-7">
          <p id="access-denied-message" className="text-sm text-slate-600">
            Page 3 is available only to users with the user role.
          </p>
          <button type="button" onClick={goBack} className="action-primary mt-5">OK</button>
        </div>
      </section>
    )
  }

  return <Outlet />
}

export default UserOnlyRoute
