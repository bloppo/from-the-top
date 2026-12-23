import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './components/ui/dialog'
import { PageHeading } from './PageShell'
import PermissionSelector from './PermissionSelector'
import { builtInRoles, requiredAdminPermissions } from './permissions'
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

type AuditEvent = {
  id: number
  event_type: string
  actor_username: string | null
  target_username: string | null
  metadata: Record<string, unknown>
  created_at: string
}

type UserForm = {
  username: string
  password: string
  role: string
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
  const { permissions, role: currentRole, logout } = useAuth()
  const [roleSaved, setRoleSaved] = useState(false)
  const canReadUsers = permissions.includes('users:read')
  const canReadRoles = permissions.includes('roles:read')
  const canReadAudit = permissions.includes('audit:read')
  const canCreate = permissions.includes('users:create')
  const canAssign = permissions.includes('users:assign-role')
  const canDisable = permissions.includes('users:disable')
  const canReset = permissions.includes('users:reset-password')
  const canManageUsers = permissions.includes('users:update') && (canAssign || canDisable || canReset)
  const canManageAccess = permissions.includes('roles:manage')
  const tabs: [AccessControlTab, string][] = []
  if (canReadUsers) tabs.push(['users', 'Users'])
  if (canReadRoles) tabs.push(['roles', 'Roles & Permissions'])
  if (canReadAudit) tabs.push(['audit', 'Audit Log'])
  const [roles, setRoles] = useState<RolePermissions[]>([])
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [form, setForm] = useState<UserForm>(initialForm)
  const [editingUsername, setEditingUsername] = useState<string | null>(null)
  const [mutationStatus, setMutationStatus] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [userSearch, setUserSearch] = useState('')
  const [activeUsersOnly, setActiveUsersOnly] = useState(false)
  const [activeTab, setActiveTab] = useState<AccessControlTab | undefined>(tabs[0]?.[0])
  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [savingRole, setSavingRole] = useState(false)
  const [editingRole, setEditingRole] = useState<string | null>(null)
  const [roleName, setRoleName] = useState('')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [roleMutationError, setRoleMutationError] = useState<string | null>(null)
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [auditStatus, setAuditStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const opener = useRef<HTMLButtonElement>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const filteredUsers = users.filter((user) =>
    (!activeUsersOnly || user.disabled !== true) &&
    user.username.toLowerCase().includes(userSearch.trim().toLowerCase()),
  )

  function withinScope(name: string) {
    if (currentRole === 'admin') return true
    if (currentRole === 'manager' && name !== 'user') return false
    if (builtInRoles.includes(name) && name !== 'user') return false
    const target = roles.find((item) => item.role === name)
    return !target || target.permissions.every((grant) => permissions.includes(grant))
  }
  const roleOptions = new Set(['user', ...roles.map(({ role }) => role), form.role].filter(withinScope))

  function canManageAccount(user: ManagedUser) {
    if (currentRole === 'manager' && user.roles.length === 0) return false
    return user.roles.every(withinScope)
  }

  const loadData = useCallback(async (signal?: AbortSignal) => {
    const [rolesResponse, usersResponse] = await Promise.all([
      canReadRoles ? fetch('/api/access-control', { credentials: 'include', signal }) : null,
      canReadUsers ? fetch('/api/users/manage', { credentials: 'include', signal }) : null,
    ])
    if (rolesResponse?.ok === false || usersResponse?.ok === false) {
      throw new Error('Unable to load access control data')
    }
    return {
      roles: rolesResponse ? (await rolesResponse.json()) as RolePermissions[] : [],
      users: usersResponse ? (await usersResponse.json()) as ManagedUser[] : [],
    }
  }, [canReadRoles, canReadUsers])

  useEffect(() => {
    if (!canReadRoles && !canReadUsers && !canReadAudit) return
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
  }, [loadData, canReadRoles, canReadUsers, canReadAudit])

  useEffect(() => {
    if (!canReadAudit || activeTab !== 'audit') {
      return
    }

    let active = true
    fetch('/api/audit-log?limit=100', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('Unable to load audit log')
        }
        return (await response.json()) as AuditEvent[]
      })
      .then((events) => {
        if (!active) {
          return
        }
        setAuditEvents(events)
        setAuditStatus('ready')
      })
      .catch((error: unknown) => {
        if (!active) {
          return
        }
        console.error('Unable to load audit log:', error)
        setAuditStatus('error')
      })

    return () => {
      active = false
    }
  }, [activeTab, canReadAudit])

  function startEditing(user: ManagedUser) {
    setEditingUsername(user.username)
    setForm({
      username: user.username,
      password: '',
      role: user.roles[0] ?? 'user',
      disabled: user.disabled === true,
    })
    setMutationError(null)
    setMutationStatus(null)
    setDialogOpen(true)
  }

  function resetForm() {
    setDialogOpen(false)
    setEditingUsername(null)
    setForm(initialForm)
    setMutationError(null)
  }

  function openRoleDialog(button: HTMLButtonElement, role?: RolePermissions) {
    opener.current = button
    setRoleDialogOpen(true)
    setEditingRole(role?.role ?? null)
    setRoleName(role?.role ?? '')
    const required = role?.role === 'admin' ? requiredAdminPermissions : []
    setSelectedPermissions([...new Set([...(role?.permissions ?? []), ...required])])
    setRoleMutationError(null)
  }

  function resetRoleForm() {
    setRoleDialogOpen(false)
    setEditingRole(null)
    setRoleName('')
    setSelectedPermissions([])
    setRoleMutationError(null)
  }

  useEffect(() => {
    if (!roleSaved) return
    const timer = window.setTimeout(() => void logout(), 5000)
    return () => window.clearTimeout(timer)
  }, [roleSaved, logout])

  async function submitRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRoleMutationError(null)
    setSavingRole(true)
    const isEditing = editingRole !== null

    try {
      const response = await fetch(
        isEditing
          ? `/api/access-control/roles/${encodeURIComponent(editingRole)}`
          : '/api/access-control/roles',
        {
          method: isEditing ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(isEditing ? {} : { role: roleName }),
            permissions: selectedPermissions,
          }),
        },
      )
      if (!response.ok) {
        throw new Error(await readError(response))
      }
      // Updating our own role invalidates this session before the PATCH returns.
      if (isEditing && (editingRole === currentRole || response.headers?.get('X-Session-Invalidated') === 'true')) {
        setRoleSaved(true)
        return
      }
      const data = await loadData()
      setRoles(data.roles)
      resetRoleForm()
    } catch (error) {
      setRoleMutationError(
        error instanceof Error ? error.message : 'Unable to save role.',
      )
    } finally {
      setSavingRole(false)
    }
  }

  async function deleteRole(role: string) {
    if (!window.confirm(`Delete the ${role} role?`)) {
      return
    }
    setRoleMutationError(null)
    try {
      const response = await fetch(
        `/api/access-control/roles/${encodeURIComponent(role)}`,
        { method: 'DELETE', credentials: 'include' },
      )
      if (!response.ok) {
        throw new Error(await readError(response))
      }
      const data = await loadData()
      setRoles(data.roles)
    } catch (error) {
      setRoleMutationError(
        error instanceof Error ? error.message : 'Unable to delete role.',
      )
    }
  }

  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMutationError(null)
    setMutationStatus(null)

    const isEditing = editingUsername !== null
    const original = users.find((user) => user.username === editingUsername)
    const body = isEditing
      ? {
          ...(canReset && form.password ? { password: form.password } : {}),
          ...(canAssign && form.role !== (original?.roles[0] ?? 'user') ? { role: form.role } : {}),
          ...(canDisable && form.disabled !== Boolean(original?.disabled) ? { disabled: form.disabled } : {}),
        }
      : {
          username: form.username,
          password: form.password,
          role: form.role,
        }

    if (isEditing && Object.keys(body).length === 0) {
      resetForm()
      return
    }
    setSaving(true)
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
    } finally {
      setSaving(false)
    }
  }

  const dialogClassName = 'max-h-[90dvh] max-w-[480px]! gap-5! overflow-y-auto border-slate-200! bg-white! text-slate-900! shadow-[0_12px_32px_#0f17292e]!'
  const dialogProps = {
    overlayClassName: 'bg-slate-900/[0.36]!',
    className: dialogClassName,
    onCloseAutoFocus(event: Event) {
      event.preventDefault()
      opener.current?.focus()
    },
  }

  if (!activeTab) {
    return <p role="alert" className="page-card">You do not have access to any administration sections.</p>
  }

  if (roleSaved) {
    return (
      <Dialog open>
        <DialogContent {...dialogProps}>
          <div role="status">
            <DialogTitle>Role saved</DialogTitle>
            <DialogDescription className="mt-2">
              Your role was updated. You?ll be redirected to log in again in 5 seconds.
            </DialogDescription>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <div className={activeTab === 'users' ? 'flex h-full flex-col' : undefined}>
      {activeTab === 'users' && (
        <style>{`
          @media (width < 64rem) {
            /* The stacked navigation shares the viewport with the user list. */
            div:has(> main #users-tab) { height: 100dvh; }
            main:has(#users-tab) { min-height: 0; padding: 1rem; }
          }
        `}</style>
      )}
      <PageHeading title="Access Control" description="Manage user accounts, roles and permissions.">
        {status === 'ready' && activeTab === 'users' && canCreate && (
          <button
            type="button"
            className="action-primary"
            onClick={(event) => {
              opener.current = event.currentTarget
              setMutationStatus(null)
              setDialogOpen(true)
            }}
          >
            <span aria-hidden="true">+ </span>Create user
          </button>
        )}
        {status === 'ready' && activeTab === 'roles' && canManageAccess && (
          <button
            type="button"
            className="action-primary"
            onClick={(event) => openRoleDialog(event.currentTarget)}
          >
            <span aria-hidden="true">+ </span>Create role
          </button>
        )}
      </PageHeading>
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
        <div className={activeTab === 'users' ? 'mt-3 flex min-h-0 flex-1 flex-col gap-3 lg:mt-7 lg:gap-6' : 'mt-7 space-y-6'}>
          <div role="tablist" aria-label="Access Control sections" className="flex shrink-0 gap-2 overflow-x-auto rounded-lg bg-slate-100 p-1">
            {tabs.map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                id={`${tab}-tab`}
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => {
                  if (tab === activeTab) return
                  if (tab === 'audit') {
                    setAuditStatus('loading')
                  }
                  setActiveTab(tab)
                }}
                className={`shrink-0 rounded-md px-4 py-2 text-sm font-medium sm:px-6 ${
                  activeTab === tab
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'users' && (canManageUsers || canCreate) && (
            <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open && !saving) resetForm() }}>
              <DialogContent {...dialogProps}>
                <div>
                  <DialogTitle className="text-2xl! leading-8!">
                    {editingUsername ? `Edit ${editingUsername}` : 'Create user'}
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-slate-500!">
                    {editingUsername
                      ? 'Manage account access and credentials.'
                      : canAssign ? 'Provision an account and assign an initial role.' : 'Create a standard user account.'}
                  </DialogDescription>
                </div>
                <form onSubmit={submitUser} className="grid gap-[21px]">
                  {!editingUsername && (
                    <label className="grid gap-1 text-sm font-medium">
                      Username
                      <input
                        required
                        minLength={3}
                        maxLength={64}
                        pattern="[a-zA-Z0-9._\-]+"
                        placeholder="Enter username"
                        value={form.username}
                        onChange={(event) => setForm({ ...form, username: event.target.value })}
                        className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 font-normal placeholder:text-slate-500"
                      />
                    </label>
                  )}
                  {(!editingUsername || canReset) && (
                    <label className="grid gap-1 text-sm font-medium">
                      {editingUsername ? 'New password (optional)' : 'Password'}
                      <input
                        required={!editingUsername}
                        minLength={12}
                        type="password"
                        autoComplete="new-password"
                        placeholder="Enter password"
                        value={form.password}
                        onChange={(event) => setForm({ ...form, password: event.target.value })}
                        className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 font-normal placeholder:text-slate-500"
                      />
                    </label>
                  )}
                  {canAssign && (
                    <label className="grid gap-1 text-sm font-medium">
                      Role
                      <select
                        value={form.role}
                        onChange={(event) => setForm({ ...form, role: event.target.value })}
                        className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 font-normal placeholder:text-slate-500"
                      >
                        {[...roleOptions].map((role) => <option key={role}>{role}</option>)}
                      </select>
                    </label>
                  )}
                  {editingUsername && canDisable && (
                    <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={form.disabled}
                        onChange={(event) => setForm({ ...form, disabled: event.target.checked })}
                      />
                      Disabled
                    </label>
                  )}
                  {mutationError && <p role="alert" className="text-sm text-red-700">{mutationError}</p>}
                  <div className="flex justify-end gap-3 text-sm font-medium">
                    <button type="button" disabled={saving} onClick={resetForm} className="rounded-md border border-slate-200 px-4 py-2 hover:bg-slate-50 sm:px-6">
                      Cancel
                    </button>
                    <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-4 py-2.5 text-white hover:bg-slate-800 disabled:opacity-60 sm:px-6">
                      {saving ? 'Saving...' : editingUsername ? 'Save changes' : 'Create user'}
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}

          {activeTab === 'roles' && (
            <section role="tabpanel" aria-labelledby="roles-tab" className="page-card space-y-4">
            <h2 id="roles-heading" className="text-2xl font-semibold text-slate-950">
              Roles and permissions
            </h2>
            {canManageAccess && (
              <Dialog open={roleDialogOpen} onOpenChange={(open) => {
                if (!open && !savingRole) resetRoleForm()
              }}>
                <DialogContent
                  {...dialogProps}
                  className={`${dialogClassName} grid-rows-[auto_minmax(0,1fr)]`}
                >
                  <div>
                    <DialogTitle className="break-words text-2xl! leading-8!">
                      {editingRole ? `Edit ${editingRole}` : 'Create role'}
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-slate-500!">
                      {editingRole ? 'Update permissions for this role.' : 'Name the role and assign its permissions.'}
                    </DialogDescription>
                  </div>
                  <form onSubmit={submitRole} className="flex min-h-0 min-w-0 flex-col gap-4">
                    <div className="-mx-1 space-y-5 overflow-y-auto px-1 py-1">
                      {!editingRole && (
                        <label className="grid gap-1 text-sm font-medium">
                          Role name
                          <input
                            disabled={savingRole}
                          required
                            minLength={2}
                            maxLength={64}
                            pattern="[a-z][a-z0-9._\-]*"
                            placeholder="Enter role name"
                            value={roleName}
                            onChange={(event) => setRoleName(event.target.value)}
                            className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 font-normal placeholder:text-slate-500"
                          />
                        </label>
                      )}
                      <PermissionSelector
                        role={editingRole}
                        original={roles.find((item) => item.role === editingRole)?.permissions ?? []}
                        selected={selectedPermissions}
                        onChange={setSelectedPermissions}
                        actorRole={currentRole}
                        grants={permissions}
                        disabled={savingRole}
                      />
                    </div>
                    {roleMutationError && <p role="alert" className="text-sm text-red-700">{roleMutationError}</p>}
                    <div className="flex justify-end gap-3 text-sm font-medium">
                      <button type="button" disabled={savingRole} onClick={resetRoleForm} className="rounded-md border border-slate-200 px-4 py-2 hover:bg-slate-50 sm:px-6">
                        Cancel
                      </button>
                      <button type="submit" disabled={savingRole} className="rounded-md bg-slate-900 px-4 py-2.5 text-white hover:bg-slate-800 disabled:opacity-60 sm:px-6">
                        {savingRole ? 'Saving...' : editingRole ? 'Save role' : 'Create role'}
                      </button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            {!roleDialogOpen && roleMutationError && <p role="alert" className="text-sm text-red-700">{roleMutationError}</p>}
            {roles.length === 0 && <p className="text-sm text-slate-600">No roles or permissions found.</p>}
            {roles.map(({ role, permissions: rolePermissions }) => (
              <section key={role} className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-semibold text-slate-950">{role}</h3>
                  {canManageAccess && withinScope(role) && (
                    <span className="flex gap-2">
                      <button type="button" onClick={(event) => openRoleDialog(event.currentTarget, { role, permissions: rolePermissions })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700">
                        Edit
                      </button>
                      {!builtInRoles.includes(role) && (
                        <button type="button" onClick={() => deleteRole(role)} className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700">
                          Delete
                        </button>
                      )}
                    </span>
                  )}
                </div>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
                  {rolePermissions.map((permission) => <li key={permission}>{permission}</li>)}
                </ul>
              </section>
            ))}
            </section>
          )}

          {activeTab === 'users' && (
            <section role="tabpanel" aria-labelledby="users-tab" className="page-card flex min-h-0 flex-1 flex-col gap-3 max-lg:p-3 lg:gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="users-heading" className="text-xl font-semibold">Users</h2>
                <p className="mt-1 text-sm text-slate-600">View accounts and manage their access.</p>
              </div>
              <span className="shrink-0 text-sm text-slate-600">{users.length} {users.length === 1 ? 'user' : 'users'}</span>
            </div>
            {mutationStatus && <p role="status" className="text-sm text-green-700">{mutationStatus}</p>}
            <div className="flex flex-wrap items-center gap-4">
              <label className="grid min-w-0 grow basis-64 text-sm sm:max-w-1/4">
                <span className="sr-only">Search by username</span>
                <input
                  type="search"
                  placeholder="Search by username"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-slate-950"
                />
              </label>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={activeUsersOnly}
                  onChange={(event) => setActiveUsersOnly(event.target.checked)}
                />
                Active users only
              </label>
            </div>
            {users.length === 0 ? (
              <p className="text-sm text-slate-600">No users found.</p>
            ) : filteredUsers.length === 0 ? (
              <p className="text-sm text-slate-600">
                {activeUsersOnly && !userSearch.trim()
                  ? 'No active users found.'
                  : 'No users match the current filters.'}
              </p>
            ) : (
              <div className="min-h-28 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-100 text-sm text-slate-600">
                    <tr>
                      <th scope="col" className="w-[30%] px-4 py-3 font-semibold">Username</th>
                      <th scope="col" className="w-[25%] px-4 py-3 font-semibold">Roles</th>
                      <th scope="col" className="w-[22%] px-4 py-3 font-semibold">Status</th>
                      {canManageUsers && (
                        <th scope="col" className="px-4 py-3 font-semibold">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredUsers.map((user) => (
                      <tr key={user.username} className="odd:bg-blue-50 even:bg-blue-100">
                        <th scope="row" className="whitespace-nowrap px-4 py-2 font-medium text-slate-950">
                          {user.username}
                        </th>
                        <td className="px-4 py-2 text-slate-600">
                          {user.roles.length > 0 ? user.roles.join(', ') : 'No roles'}
                        </td>
                        <td className="px-4 py-2 text-slate-600">
                          <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${user.disabled ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-800'}`}>
                            {user.disabled ? 'Inactive' : 'Active'}
                          </span>
                        </td>
                        {canManageUsers && (
                          <td className="px-4 py-2">
                            {canManageAccount(user) && (
                              <button type="button" onClick={(event) => { opener.current = event.currentTarget; startEditing(user) }} className="rounded-lg border border-slate-200 bg-blue-200 px-4 py-2 font-medium hover:bg-blue-300">
                                Manage
                              </button>
                            )}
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
            <section role="tabpanel" aria-labelledby="audit-tab" className="page-card space-y-4">
              <h2 id="audit-heading" className="text-2xl font-semibold text-slate-950">
                Audit log
              </h2>
              {auditStatus === 'loading' && (
                <p role="status" className="text-sm text-slate-600">Loading audit events...</p>
              )}
              {auditStatus === 'error' && (
                <p role="alert" className="text-sm text-red-700">Unable to load audit events.</p>
              )}
              {auditStatus === 'ready' && auditEvents.length === 0 && (
                <p className="text-sm text-slate-600">No audit events found.</p>
              )}
              {auditStatus === 'ready' && auditEvents.length > 0 && (
                <div className="max-h-96 overflow-auto rounded-2xl border border-slate-200">
                  <table className="min-w-full text-left text-sm">
                    <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">Event</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Actor</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Target</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {auditEvents.map((event) => (
                        <tr key={event.id} className="odd:bg-blue-50 even:bg-blue-100">
                          <td className="px-5 py-4 font-medium text-slate-950">{event.event_type}</td>
                          <td className="px-5 py-4 text-slate-600">{event.actor_username || 'System'}</td>
                          <td className="px-5 py-4 text-slate-600">{event.target_username || '-'}</td>
                          <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                            {new Date(event.created_at).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default AccessControl
