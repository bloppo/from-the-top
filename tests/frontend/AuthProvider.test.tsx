import { act, render, screen, waitFor } from '@testing-library/react'
import AuthProvider from '../../src/AuthProvider'
import { useAuth } from '../../src/auth'

function SessionState() {
  const { authenticated, role, loading } = useAuth()
  return (
    <output>
      {loading ? 'loading' : `${authenticated}:${role ?? 'none'}`}
    </output>
  )
}

describe('AuthProvider', () => {
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('initializes from the backend session response', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        username: 'demo',
        role: 'admin',
        permissions: ['users:read', 'access-control:read'],
      }),
    })

    render(
      <AuthProvider>
        <SessionState />
      </AuthProvider>,
    )

    expect(await screen.findByText('true:admin')).toBeInTheDocument()
  })

  it('logs out after inactivity', async () => {
    jest.useFakeTimers()
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      if (input === '/api/session') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            username: 'demo',
            role: 'admin',
            permissions: ['users:read', 'access-control:read'],
          }),
        }
      }

      return { ok: true, status: 204, json: async () => undefined }
    })

    render(
      <AuthProvider>
        <SessionState />
      </AuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('true:admin')).toBeInTheDocument()
    })

    await act(async () => {
      jest.advanceTimersByTime(15 * 60_000)
    })

    expect(await screen.findByText('false:none')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/logout', {
      method: 'POST',
      credentials: 'include',
    })
  })
})
