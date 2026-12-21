import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import PageShell from './PageShell'
import { useAuth } from './auth'

type RolePermissions = {
  role: string
  permissions: string[]
}

type ManagedUser = {
  username: string
  roles: string[]
  disabled?: boolean
}

type UserForm = {
  username: string
  password: string
  role: 'admin' | 'user'
  disabled: boolean
}

type AccessControlTab = 'users' | 'roles' | 'audit'

const initialForm: UserForm = {
  username: '',
  password: '',
  role: 'user',
  disabled: false,
}

async function readError(response: Response) {
  try {
    const body = (await response.json()) as { error?: string }
    return body.error || 'Request failed.'
  } catch {
    return 'Request failed.'
  }
}

function AccessControl() {
  const { permissions } = useAuth()
  const canManageUsers = permissions.includes('users:manage')
  const [roles, setRoles] = useState<RolePermissions[]>([])
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [form, setForm] = useState<UserForm>(initialForm)
  const [editingUsername, setEditingUsername] = useState<string | null>(null)
  const [mutationStatus, setMutationStatus] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [userSearch, setUserSearch] = useState('')
  const [activeTab, setActiveTab] = useState<AccessControlTab>('users')
  const userFormRef = useRef<HTMLFormElement>(null)
  const filteredUsers = users.filter((user) =>
    user.username.toLowerCase().includes(userSearch.trim().toLowerCase()),
  )

  async function loadData(signal?: AbortSignal) {
    const [rolesResponse, usersResponse] = await Promise.all([
      fetch('/api/access-control', { credentials: 'include', signal }),
      fetch('/api/users/manage', { credentials: 'include', signal }),
    ])
    if (!rolesResponse.ok || !usersResponse.ok) {
      throw new Error('Unable to load access control data')
    }
    return {
      roles: (await rolesResponse.json()) as RolePermissions[],
      users: (await usersResponse.json()) as ManagedUser[],
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    loadData(controller.signal)
      .then((data) => {
        setRoles(data.roles)
        setUsers(data.users)
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        console.error('Unable to load access control data:', error)
        setStatus('error')
      })
    return () => controller.abort()
  }, [])

  function startEditing(user: ManagedUser) {
    setEditingUsername(user.username)
    setForm({
      username: user.username,
      password: '',
      role: user.roles.includes('admin') ? 'admin' : 'user',
      disabled: user.disabled === true,
    })
    setMutationError(null)
    setMutationStatus(null)
    userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function resetForm() {
    setEditingUsername(null)
    setForm(initialForm)
    setMutationError(null)
  }

  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMutationError(null)
    setMutationStatus(null)

    const isEditing = editingUsername !== null
    const body = isEditing
      ? {
          ...(form.password ? { password: form.password } : {}),
          role: form.role,
          disabled: form.disabled,
        }
      : {
          username: form.username,
          password: form.password,
          role: form.role,
        }

    try {
      const response = await fetch(
        isEditing
          ? `/api/users/manage/${encodeURIComponent(editingUsername)}`
          : '/api/users/manage',
        {
          method: isEditing ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      )
      if (!response.ok) {
        throw new Error(await readError(response))
      }

      const data = await loadData()
      setUsers(data.users)
      setRoles(data.roles)
      setMutationStatus(isEditing ? 'User updated.' : 'User created.')
      resetForm()
    } catch (error) {
      setMutationError(
        error instanceof Error ? error.message : 'Unable to save user.',
      )
    }
  }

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
            <div role="tablist" aria-label="Access Control sections" className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {[
                ['users', 'Users'],
                ['roles', 'Roles & Permissions'],
                ['audit', 'Audit Log'],
              ].map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  id={`${tab}-tab`}
                  role="tab"
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab as AccessControlTab)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    activeTab === tab
                      ? 'bg-slate-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'users' && canManageUsers && (
              <section aria-labelledby="manage-user-heading" className="space-y-4">
                <h2 id="manage-user-heading" className="text-2xl font-semibold text-slate-950">
                  {editingUsername ? `Edit ${editingUsername}` : 'Provision user'}
                </h2>
                <form ref={userFormRef} onSubmit={submitUser} className="grid gap-3 rounded-2xl border border-slate-200 p-5 sm:grid-cols-2">
                  {!editingUsername && (
                    <label className="grid gap-1 text-sm text-slate-600">
                      Username
                      <input
                        required
                        minLength={3}
                        maxLength={64}
                        pattern="[a-zA-Z0-9._-]+"
                        value={form.username}
                        onChange={(event) => setForm({ ...form, username: event.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-slate-950"
                      />
                    </label>
                  )}
                  <label className="grid gap-1 text-sm text-slate-600">
                    {editingUsername ? 'New password (optional)' : 'Password'}
                    <input
                      required={!editingUsername}
                      minLength={12}
                      type="password"
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-slate-950"
                    />
                  </label>
                  <label className="grid gap-1 text-sm text-slate-600">
                    Role
                    <select
                      value={form.role}
                      onChange={(event) => setForm({ ...form, role: event.target.value as UserForm['role'] })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-slate-950"
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </label>
                  {editingUsername && (
                    <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={form.disabled}
                        onChange={(event) => setForm({ ...form, disabled: event.target.checked })}
                      />
                      Disabled
                    </label>
                  )}
                  <div className="flex gap-2 sm:col-span-2">
                    <button type="submit" className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white">
                      {editingUsername ? 'Save changes' : 'Create user'}
                    </button>
                    {editingUsername && (
                      <button type="button" onClick={resetForm} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
                {mutationStatus && <p role="status" className="text-sm text-green-700">{mutationStatus}</p>}
                {mutationError && <p role="alert" className="text-sm text-red-700">{mutationError}</p>}
              </section>
            )}

            {activeTab === 'roles' && (
              <section role="tabpanel" aria-labelledby="roles-tab" className="space-y-4">
              <h2 id="roles-heading" className="text-2xl font-semibold text-slate-950">
                Roles and permissions
              </h2>
              {roles.length === 0 && <p className="text-sm text-slate-600">No roles or permissions found.</p>}
              {roles.map(({ role, permissions: rolePermissions }) => (
                <section key={role} className="rounded-2xl border border-slate-200 p-5">
                  <h3 className="text-lg font-semibold text-slate-950">{role}</h3>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
                    {rolePermissions.map((permission) => <li key={permission}>{permission}</li>)}
                  </ul>
                </section>
              ))}
              </section>
            )}

            {activeTab === 'users' && (
              <section role="tabpanel" aria-labelledby="users-tab" className="space-y-4">
              <h2 id="users-heading" className="text-2xl font-semibold text-slate-950">Users</h2>
              <label className="grid max-w-md gap-1 text-sm text-slate-600">
                Search by username
                <input
                  type="search"
                  placeholder="Search users"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-slate-950"
                />
              </label>
              {users.length === 0 ? (
                <p className="text-sm text-slate-600">No users found.</p>
              ) : filteredUsers.length === 0 ? (
                <p className="text-sm text-slate-600">No users match that username.</p>
              ) : (
                <div className="max-h-96 overflow-auto rounded-2xl border border-slate-200">
                  <table className="min-w-full text-left text-sm">
                    <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">Username</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Roles</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                        {canManageUsers && (
                          <th scope="col" className="px-5 py-3 font-semibold">Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredUsers.map((user) => (
                        <tr key={user.username} className="bg-white">
                          <th scope="row" className="whitespace-nowrap px-5 py-4 font-medium text-slate-950">
                            {user.username}
                          </th>
                          <td className="px-5 py-4 text-slate-600">
                            {user.roles.length > 0 ? user.roles.join(', ') : 'No roles'}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {user.disabled ? 'Disabled' : 'Active'}
                          </td>
                          {canManageUsers && (
                            <td className="px-5 py-4">
                              <button type="button" onClick={() => startEditing(user)} className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-700">
                                Edit
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              </section>
            )}

            {activeTab === 'audit' && (
              <section role="tabpanel" aria-labelledby="audit-tab" className="space-y-4">
                <h2 id="audit-heading" className="text-2xl font-semibold text-slate-950">
                  Audit log
                </h2>
                <p className="text-sm text-slate-600">
                  Authentication and user-management events are currently available in the backend structured logs, but are not yet queryable in this page.
                </p>
              </section>
            )}
          </div>
        )}
      </section>
    </PageShell>
  )
}

export default AccessControl
