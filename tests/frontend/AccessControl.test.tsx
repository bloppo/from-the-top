import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import AccessControl from '../../src/AccessControl'

jest.mock('../../src/auth', () => ({
  useAuth: () => ({
    authenticated: true,
    role: 'admin',
    permissions: ['users:read', 'users:manage', 'access-control:read'],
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
      expect(screen.getByRole('heading', { name: 'admin' })).toBeInTheDocument()
    })
    expect(screen.getByText('users:read')).toBeInTheDocument()
    expect(screen.getByText('access-control:read')).toBeInTheDocument()
    expect(screen.getByText('demo')).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Username' })).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create user' })).toBeInTheDocument()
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
