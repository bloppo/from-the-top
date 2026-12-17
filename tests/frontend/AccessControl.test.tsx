import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import AccessControl from '../../src/AccessControl'

jest.mock('../../src/auth', () => ({
  useAuth: () => ({
    authenticated: true,
    role: 'admin',
    permissions: ['users:read', 'access-control:read'],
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
})
