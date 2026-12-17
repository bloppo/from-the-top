import { useEffect, useState } from 'react'
import PageShell from './PageShell'

type RolePermissions = {
  role: string
  permissions: string[]
}

type ManagedUser = {
  username: string
  roles: string[]
}

function AccessControl() {
  const [roles, setRoles] = useState<RolePermissions[]>([])
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    Promise.all([
      fetch('/api/access-control', {
        credentials: 'include',
        signal: controller.signal,
      }),
      fetch('/api/users/manage', {
        credentials: 'include',
        signal: controller.signal,
      }),
    ])
      .then(async ([rolesResponse, usersResponse]) => {
        if (!rolesResponse.ok || !usersResponse.ok) {
          throw new Error('Unable to load access control data')
        }

        return {
          roles: (await rolesResponse.json()) as RolePermissions[],
          users: (await usersResponse.json()) as ManagedUser[],
        }
      })
      .then((data) => {
        if (!active) {
          return
        }

        setRoles(data.roles)
        setUsers(data.users)
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (!active) {
          return
        }

        console.error('Unable to load access control data:', error)
        setStatus('error')
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return (
    <PageShell>
      <section className="px-6 py-10 sm:px-10 sm:py-14 lg:px-16">
              <h1 className="text-4xl font-semibold tracking-[-0.06em] text-slate-950 sm:text-5xl">
                Access Control
              </h1>
        {status === 'loading' && (
                <p role="status" className="mt-6 text-sm text-slate-600">
                  Loading roles and permissions...
                </p>
              )}
        {status === 'error' && (
                <p role="alert" className="mt-6 text-sm text-red-700">
                  Unable to load roles and permissions.
                </p>
              )}
        {status === 'ready' && (
          <div className="mt-8 space-y-10">
            <section aria-labelledby="roles-heading" className="space-y-4">
              <h2 id="roles-heading" className="text-2xl font-semibold text-slate-950">
                Roles and permissions
              </h2>
                  {roles.length === 0 && (
                    <p className="text-sm text-slate-600">
                      No roles or permissions found.
                    </p>
                  )}
                  {roles.map(({ role, permissions }) => (
                    <section
                      key={role}
                      className="rounded-2xl border border-slate-200 p-5"
                    >
                      <h2 className="text-lg font-semibold text-slate-950">
                        {role}
                      </h2>
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
                        {permissions.map((permission) => (
                          <li key={permission}>{permission}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
            </section>
            <section aria-labelledby="users-heading" className="space-y-4">
              <h2 id="users-heading" className="text-2xl font-semibold text-slate-950">
                Users
              </h2>
              {users.length === 0 ? (
                <p className="text-sm text-slate-600">No users found.</p>
              ) : (
                <ul className="space-y-3">
                  {users.map(({ username, roles: userRoles }) => (
                    <li
                      key={username}
                      className="flex flex-col gap-2 rounded-2xl border border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="font-medium text-slate-950">
                        {username}
                      </span>
                      <span className="text-sm text-slate-600">
                        {userRoles.length > 0 ? userRoles.join(', ') : 'No roles'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </section>
    </PageShell>
  )
}

export default AccessControl
