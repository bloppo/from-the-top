import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import AccessControl from '../../src/AccessControl'

jest.mock('../../src/auth', () => ({
  useAuth: () => ({
    authenticated: true,
    role: 'admin',
    permissions: ['users:read', 'users:manage', 'access-control:read', 'access-control:manage'],
    loading: false,
    storageError: null,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}))

describe('Access Control', () => {
  afterEach(() => {
    jest.restoreAllMocks()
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
                permissions: ['users:read', 'access-control:read'],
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
    expect(screen.getByText('access-control:read')).toBeInTheDocument()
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
          : [{ role: 'admin', permissions: ['users:manage'] }],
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

  it('shows active users by default and all users when unchecked', async () => {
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
    expect(screen.queryByText('disabled-user')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Active users only' }))
    expect(screen.getByText('disabled-user')).toBeInTheDocument()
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
            : [{ role: 'admin', permissions: ['users:manage'] }],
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

  it('scrolls the management form into view when editing a user', async () => {
    const scrollIntoView = jest.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: true,
      status: 200,
      json: async () =>
        input === '/api/users/manage'
          ? [{ username: 'demo', roles: ['admin'] }]
          : [{ role: 'admin', permissions: ['users:manage'] }],
    }))

    render(
      <MemoryRouter>
        <AccessControl />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    })
  })
})
