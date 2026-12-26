import { memo, useEffect, useState } from 'react'
import { authenticatedFetch, useAuth } from './auth'

type User = { username: string; roles: string[]; disabled: boolean }

const UsersTable = memo(function UsersTable() {
  const [users, setUsers] = useState<User[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function loadUsers() {
      try {
        const response = await authenticatedFetch('/api/users/manage', { signal })
        if (!response.ok) throw new Error('Unable to load users')
        const data: User[] = await response.json()
        if (!signal.aborted) setUsers(data)
      } catch {
        if (!signal.aborted) setFailed(true)
      }
    }
    void loadUsers()
    return () => controller.abort()
  }, [])

  return (
    <div className="mx-auto mt-1.5 max-h-96 min-h-25 w-full max-w-3xl overflow-auto border border-gray-300">
      <table aria-label="Users" className="w-full min-w-[420px] table-fixed border-separate border-spacing-0 bg-white text-left text-[15px] text-slate-700 [overflow-wrap:anywhere] [&_tr>*]:h-12 [&_tr>*]:border-gray-300 [&_tr>*]:px-4 [&_tr>*:not(:last-child)]:border-r [&_tbody_tr:not(:last-child)>td]:border-b">
        <thead className="sticky top-0 bg-blue-200 text-blue-900">
          <tr>
            <th scope="col" className="w-[39%] border-b font-semibold">Username</th>
            <th scope="col" className="w-[31.25%] border-b font-semibold">Role</th>
            <th scope="col" className="border-b font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {users?.length ? users.map(user => (
            <tr key={user.username} className="odd:bg-blue-50 even:bg-blue-100">
              <td>{user.username}</td>
              <td>{user.roles.join(', ') || 'Unassigned'}</td>
              <td>{user.disabled ? 'Inactive' : 'Active'}</td>
            </tr>
          )) : (
            <tr>
              <td colSpan={3}>
                {failed ? <span role="alert">Unable to load users.</span> : (
                  <span role="status">{users ? 'No users found.' : 'Loading users…'}</span>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
})

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

export default function Page4() {
  const { permissions } = useAuth()
  const [now, setNow] = useState(() => new Date())
  const [running, setRunning] = useState(true)

  useEffect(() => {
    if (!running) {
      return
    }

    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  const hours = now.getHours()
  const digits = [hours % 12 || 12, now.getMinutes(), now.getSeconds()].map(twoDigits).join(':')

  return (
    <div className="flex h-full flex-col gap-[7px]">
      <header className="flex h-16 shrink-0 items-center justify-center">
        <h1 className="text-center text-5xl font-semibold leading-none tracking-[-0.75px]">Page 4 Ho !</h1>
      </header>
      <div className="shrink-0 p-4 sm:p-6 lg:p-8">
        <div className="@container mx-auto grid min-h-[25dvh] w-1/2 place-items-center rounded-2xl bg-[#0F172A] p-8 sm:p-12 lg:min-h-0">
          <div className="grid justify-items-center gap-8">
            <time
              dateTime={now.toISOString()}
              className="flex items-baseline gap-[0.25em] font-mono text-[min(7cqw,5rem)] font-semibold leading-none text-[#E0F2FE]"
            >
              {digits}{' '}
              <span className="text-[0.4em]">{hours < 12 ? 'AM' : 'PM'}</span>
            </time>
            <button
              type="button"
              onClick={() => setRunning((current) => !current)}
              className="rounded-lg bg-[#E0F2FE] px-4 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-white"
            >
              {running ? 'Stop clock' : 'Start clock'}
            </button>
          </div>
        </div>
      </div>
      {permissions.includes('users:read') && <UsersTable />}
    </div>
  )
}
