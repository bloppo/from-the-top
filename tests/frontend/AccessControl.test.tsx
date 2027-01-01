import userEvent from '@testing-library/user-event'
import { within, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { permissionLimit, pages, canAccess } from '../../src/permissions'
import AccessControl from '../../src/AccessControl'

const adminPermissions = [
  'users:read', 'users:create', 'users:update', 'users:disable', 'users:reset-password',
  'users:assign-role', 'roles:read', 'roles:manage', 'audit:read',
]
let mockRole = 'admin'
let mockPermissions = adminPermissions
const mockLogout = jest.fn()
const mockEndSession = jest.fn()

jest.mock('../../src/auth', () => ({
  ...jest.requireActual('../../src/auth'),
  useAuth: () => ({
    authenticated: true,
    role: mockRole,
    permissions: mockPermissions,
    loading: false,
    storageError: null,
    login: jest.fn(),
    logout: mockLogout,
    endSession: mockEndSession,
  }),
}))

describe('Access Control', () => {
  afterEach(() => {
    jest.useRealTimers()
    mockRole = 'admin'
    mockPermissions = adminPermissions
    jest.clearAllMocks()
    jest.restoreAllMocks()
  })

  function renderAccounts(role: string) {
    mockRole = role
    mockPermissions = permissionLimit(role) ?? adminPermissions
    const names = ['admin', 'manager', 'auditor', 'user', 'custom']
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () => input === '/api/users/manage'
        ? [
            ...names.map((name) => ({ username: name + '-account', roles: [name] })),
            { username: 'unassigned', roles: [] },
            { username: 'mixed', roles: ['user', 'manager'] },
          ]
        : names.map((name) => ({ role: name, permissions: permissionLimit(name) ?? [] })),
    }))
    render(<MemoryRouter><AccessControl /></MemoryRouter>)
    return userEvent.setup()
  }

  it('requires a separate sculpture read grant', () => {
    const page = pages.find(item => item.path === '/page10')!
    expect(canAccess(page, ['sculpture:create','sculpture:update','sculpture:delete'])).toBe(false)
    expect(canAccess(page, ['designer:read', 'erd:read'])).toBe(false)
    expect(canAccess(page, ['sculpture:read'])).toBe(true)
  })

  it('requires a separate read grant for ER Designer', () => {
    const page = pages.find(item => item.path === '/page9')!
    expect(canAccess(page, ['designer:read', 'erd:update'])).toBe(false)
    expect(canAccess(page, ['erd:read'])).toBe(true)
  })

  it('makes the designer a separately assignable workspace', () => {
    const page = pages.find(item => item.path === '/page8')!
    expect(canAccess(page, adminPermissions)).toBe(false)
    expect(canAccess(page, ['designer:read'])).toBe(true)
  })

  it('gives managers controls for standard accounts only', async () => {
    const user = renderAccounts('manager')
    const manage = await screen.findByRole('button', { name: 'Manage' })
    expect(manage.closest('tr')).toHaveTextContent('user-account')
    expect(screen.getAllByRole('tab')).toHaveLength(1)
    expect(pages.filter((page) => canAccess(page, mockPermissions)).map(page => page.path))
      .toEqual(['/', '/page2', '/page3', '/page4', '/page5', '/page6', '/page7', '/access-control'])
    await user.click(manage)
    expect(screen.getByLabelText(/New password/)).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: 'Disabled' })).toBeEnabled()
    expect(screen.queryByRole('combobox')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Create user' }))
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('gives auditors all three read-only tabs and only two sidebar pages', async () => {
    const user = renderAccounts('auditor')
    await screen.findByRole('table')
    expect(pages.filter((page) => canAccess(page, mockPermissions)).map((page) => page.path))
      .toEqual(['/', '/access-control'])
    expect(screen.getAllByRole('tab')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: /Manage|Create user/ })).toBeNull()
    await user.click(screen.getByRole('tab', { name: 'Roles & Permissions' }))
    expect(screen.getByRole('heading', { name: 'manager' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /Edit|Delete|Create role/ })).toBeNull()
  })

  it('exposes provisioned roles to admins and protects all four built-ins from deletion', async () => {
    const user = renderAccounts('admin')
    await user.click(await screen.findByRole('button', { name: 'Create user' }))
    for (const name of ['manager', 'auditor']) {
      expect(screen.getByRole('option', { name })).toBeInTheDocument()
    }
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('tab', { name: 'Roles & Permissions' }))
    const remove = screen.getByRole('button', { name: 'Delete' })
    expect(remove.closest('section')).toHaveTextContent('custom')
  })

  it('displays roles and permissions from the backend', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () =>
        input === '/api/users/manage'
          ? [{ username: 'demo', roles: ['admin'] }]
          : [
              {
                role: 'admin',
                permissions: ['users:read', 'roles:read'],
              },
            ],
    }))

    render(
      <MemoryRouter>
        <AccessControl />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('table')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Create user' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Roles & Permissions' }))
    expect(screen.getByRole('heading', { name: 'admin' })).toBeInTheDocument()
    expect(screen.getByText('users:read')).toBeInTheDocument()
    expect(screen.getByText('roles:read')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create role' })).toBeInTheDocument()
  })

  it('filters users by username and shows a no-match state', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () =>
        input === '/api/users/manage'
          ? [
              { username: 'demo', roles: ['admin'] },
              { username: 'another-user', roles: ['user'] },
            ]
          : [{ role: 'admin', permissions: ['users:update'] }],
    }))

    render(
      <MemoryRouter>
        <AccessControl />
      </MemoryRouter>,
    )

    const search = await screen.findByRole('searchbox', {
      name: 'Search by username',
    })

    fireEvent.change(search, { target: { value: 'ANOTHER' } })
    expect(screen.getByText('another-user')).toBeInTheDocument()
    expect(screen.queryByText('demo')).not.toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'missing' } })
    expect(screen.getByText('No users match the current filters.')).toBeInTheDocument()
  })

  it('shows all users by default and filters out disabled accounts when checked', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () =>
        input === '/api/users/manage'
          ? [
              { username: 'active-user', roles: ['user'], disabled: false },
              { username: 'disabled-user', roles: ['user'], disabled: true },
            ]
          : [{ role: 'user', permissions: [] }],
    }))

    render(
      <MemoryRouter>
        <AccessControl />
      </MemoryRouter>,
    )

    expect(await screen.findByText('active-user')).toBeInTheDocument()
    expect(screen.getByText('disabled-user')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Active users only' }))
    expect(screen.queryByText('disabled-user')).not.toBeInTheDocument()
  })

  it('filters audit events and displays permission changes and IP address', async () => {
    mockPermissions = ['audit:read']
    const user = userEvent.setup()
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, status: 200, json: async () => [{
        id: '1', event_type: 'role_updated', actor_username: 'demo', target_username: null,
        created_at: '2026-01-02T10:00:00Z', ip_address: '127.0.0.1',
        metadata: { role: 'editor', added: ['audit:read'], removed: ['roles:read'], revokedCount: 2 },
      }],
    })
    render(<MemoryRouter><AccessControl /></MemoryRouter>)
    await user.type(await screen.findByRole('searchbox'), 'editor')
    await user.selectOptions(screen.getByLabelText('Event type'), 'role_updated')
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-01' } })
    fireEvent.change(screen.getByLabelText('Through'), { target: { value: '2026-01-02' } })
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    const path = String(fetchMock.mock.calls.at(-1)?.[0])
    const params = new URL(path, 'http://localhost').searchParams
    expect(params.get('search')).toBe('editor')
    expect(params.get('type')).toBe('role_updated')
    expect(params.get('from')).toBe(new Date(2026, 0, 1).toISOString())
    expect(params.get('until')).toBe(new Date(2026, 0, 3).toISOString())
    await user.click(await screen.findByRole('button', { name: 'Details' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText('127.0.0.1')).toBeVisible()
    expect(dialog.getByText('audit:read')).toBeVisible()
    expect(dialog.getByText('roles:read')).toBeVisible()
  })

  function renderSessions(canRevoke = true) {
    mockPermissions = canRevoke ? ['sessions:read', 'sessions:revoke'] : ['sessions:read']
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (_, options) => ({
      ok: true, status: 200,
      json: async () => options?.method === 'DELETE' ? { current: true, revokedCount: 1 } : [{
        username: 'demo', role: 'admin', current: true, reference: 'public-ref',
        loggedInAt: 500, expiresAt: 10000,
      }],
    }))
    render(<MemoryRouter><AccessControl /></MemoryRouter>)
    return fetchMock
  }

  it('lists the current session without write controls for read-only access', async () => {
    renderSessions(false)
    expect(await screen.findByText('Current')).toBeVisible()
    expect(screen.queryByRole('button', { name: /Revoke/ })).toBeNull()
  })

  it.each([
    ['Revoke', '/api/sessions/public-ref'],
    ['Revoke all', '/api/sessions/user/demo'],
  ])('confirms %s and ends the current session', async (label, path) => {
    const user = userEvent.setup()
    const fetchMock = renderSessions()
    await user.click(await screen.findByRole('button', { name: label }))
    expect(screen.getByRole('dialog')).toHaveTextContent('includes your current session')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: label }))
    await user.click(screen.getByRole('button', { name: 'Confirm revocation' }))
    expect(fetchMock).toHaveBeenCalledWith(path, { method: 'DELETE', credentials: 'include' })
    expect(mockEndSession).toHaveBeenCalledTimes(1)
  })

  it('loads audit events when the audit tab is selected', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () =>
        input === '/api/audit-log?limit=100'
          ? [
              {
                id: 1,
                event_type: 'login_succeeded',
                actor_username: 'demo',
                target_username: 'demo',
                metadata: {},
                created_at: '2026-12-21T12:00:00.000Z',
              },
            ]
          : input === '/api/users/manage'
            ? [{ username: 'demo', roles: ['admin'] }]
            : [{ role: 'admin', permissions: ['users:update'] }],
    }))

    render(
      <MemoryRouter>
        <AccessControl />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('tab', { name: 'Audit Log' }))
    expect(await screen.findByText('login_succeeded')).toBeInTheDocument()
    expect(screen.getAllByText('demo')).toHaveLength(2)
  })

  it('displays an empty state when no roles are returned', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (_input) => ({
      ok: true,
      status: 200,
      json: async () => [],
    }))

    render(
      <MemoryRouter>
        <AccessControl />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('tab', { name: 'Roles & Permissions' }))
    expect(
      await screen.findByText('No roles or permissions found.'),
    ).toBeInTheDocument()
  })

  function renderUsers(count = 1) {
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () => input === '/api/users/manage'
        ? Array.from({ length: count }, (_, i) => ({ username: `demo${i}`, roles: ['editor'] }))
        : [{ role: 'editor', permissions: ['users:read'] }],
    }))
    render(<MemoryRouter><AccessControl /></MemoryRouter>)
    return fetchMock
  }

  async function openRoles() {
    const user = userEvent.setup()
    const fetchMock = renderUsers()
    await user.click(await screen.findByRole('tab', { name: 'Roles & Permissions' }))
    return { user, fetchMock }
  }

  it('creates a role with selected permissions and restores focus', async () => {
    const { user, fetchMock } = await openRoles()
    const create = screen.getByRole('button', { name: 'Create role' })
    expect(screen.queryByLabelText('Role name')).toBeNull()
    await user.click(create)
    const dialog = within(screen.getByRole('dialog', { name: 'Create role' }))
    await user.type(dialog.getByLabelText('Role name'), 'report-reader')
    await user.click(dialog.getByRole('checkbox', { name: 'Page 2' }))
    await user.click(dialog.getByRole('checkbox', { name: 'View users' }))
    await user.click(dialog.getByRole('button', { name: 'Create role' }))
    await waitFor(() => expect(create).toHaveFocus())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/access-control/roles', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ role: 'report-reader', permissions: ['page2:read', 'users:read'] }),
    }))
  })

  it('keeps a failed role submission in the dialog and clears it on cancel', async () => {
    const { user, fetchMock } = await openRoles()
    const create = screen.getByRole('button', { name: 'Create role' })
    await user.click(create)
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByLabelText('Role name'), 'editor')
    await user.click(dialog.getByRole('checkbox', { name: 'View roles' }))
    fetchMock.mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ error: 'Role exists.' }) })
    await user.click(dialog.getByRole('button', { name: 'Create role' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent('Role exists.')
    expect(dialog.getByLabelText('Role name')).toHaveValue('editor')
    expect(dialog.getByRole('checkbox', { name: 'View roles' })).toBeChecked()
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    await user.click(create)
    expect(screen.getByLabelText('Role name')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'View roles' })).not.toBeChecked()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('confirms an own-role save and signs out without refreshing the invalid session', async () => {
    const user = userEvent.setup()
    const permissions = adminPermissions
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () => input === '/api/access-control' ? [{ role: 'admin', permissions }] : [],
    }))
    render(<MemoryRouter><AccessControl /></MemoryRouter>)
    await user.click(await screen.findByRole('tab', { name: 'Roles & Permissions' }))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('checkbox', { name: 'View users' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Page 2' }))
    fetchMock.mockClear()
    jest.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Save role' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Role saved')
    expect(screen.getByRole('status')).toHaveTextContent('log in again')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/access-control/roles/admin', expect.objectContaining({
      method: 'PATCH',
    }))
    expect(mockLogout).not.toHaveBeenCalled()
    jest.advanceTimersByTime(5000)
    expect(mockLogout).toHaveBeenCalledTimes(1)
  })

  it('edits existing permissions without renaming the role', async () => {
    const { user, fetchMock } = await openRoles()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Edit editor' }))
    expect(dialog.queryByLabelText('Role name')).toBeNull()
    expect(dialog.getByRole('checkbox', { name: 'View users' })).toBeChecked()
    await user.click(dialog.getByRole('checkbox', { name: 'Page 2' }))
    await user.click(dialog.getByRole('button', { name: 'Save role' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/access-control/roles/editor', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ permissions: ['users:read', 'page2:read'] }),
    }))
  })

  it('loads only the audit log for an audit reader', async () => {
    mockPermissions = ['audit:read']
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, status: 200, json: async () => [],
    })
    render(<MemoryRouter><AccessControl /></MemoryRouter>)
    expect(await screen.findByText('No audit events found.')).toBeInTheDocument()
    expect(screen.getAllByRole('tab')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/audit-log?limit=100', expect.anything())
  })

  it('lets a role reader see roles without management actions or user requests', async () => {
    mockPermissions = ['roles:read']
    const fetchMock = renderUsers()
    expect(await screen.findByRole('heading', { name: 'editor' })).toBeVisible()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Create role' })).toBeNull()
  })

  it('limits account changes to the permitted fields', async () => {
    mockPermissions = ['users:read', 'users:update', 'users:disable']
    const user = userEvent.setup()
    const fetchMock = renderUsers()
    await user.click(await screen.findByRole('button', { name: 'Manage' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.queryByRole('combobox')).toBeNull()
    expect(dialog.queryByLabelText(/password/)).toBeNull()
    await user.click(dialog.getByRole('checkbox', { name: 'Disabled' }))
    await user.click(dialog.getByRole('button', { name: 'Save changes' }))
    expect(fetchMock).toHaveBeenCalledWith('/api/users/manage/demo0', expect.objectContaining({
      method: 'PATCH', body: JSON.stringify({ disabled: true }),
    }))
    expect(screen.queryByRole('button', { name: 'Create user' })).toBeNull()
  })

  it('makes no requests without a section read permission', () => {
    mockPermissions = []
    const fetchMock = renderUsers()
    expect(screen.getByRole('alert')).toHaveTextContent('do not have access')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('opens Manage with the current role and returns focus on cancel', async () => {
    const user = userEvent.setup()
    renderUsers()
    const manage = await screen.findByRole('button', { name: 'Manage' })
    await user.click(manage)
    expect(screen.getByRole('dialog', { name: 'Edit demo0' })).toBeVisible()
    expect(screen.getByRole('combobox')).toHaveValue('editor')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(manage).toHaveFocus()
  })

  it('creates a user and closes the dialog', async () => {
    const user = userEvent.setup()
    const fetchMock = renderUsers()
    await user.click(await screen.findByRole('button', { name: 'Create user' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByLabelText('Username'), 'newuser')
    await user.type(dialog.getByLabelText('Password'), 'Example12345!')
    await user.click(dialog.getByRole('button', { name: 'Create user' }))
    expect(await screen.findByText('User created.')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/manage', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ username: 'newuser', password: 'Example12345!', role: 'user' }),
    }))
  })

  it('lists all users together and filters the entire list on search', async () => {
    const user = userEvent.setup()
    renderUsers(11)
    expect(await screen.findAllByRole('rowheader')).toHaveLength(11)
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
    expect(screen.getByText('demo10')).toBeVisible()
    await user.type(screen.getByRole('searchbox'), 'demo0')
    expect(screen.getByText('demo0')).toBeVisible()
    expect(screen.getAllByRole('rowheader')).toHaveLength(1)
  })
})
