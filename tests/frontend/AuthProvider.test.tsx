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
    jest.clearAllMocks()
    jest.restoreAllMocks()
  })

  it('initializes from the backend session response', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        username: 'demo',
        role: 'reviewer',
        permissions: ['users:read', 'roles:read'],
      }),
    })

    render(
      <AuthProvider>
        <SessionState />
      </AuthProvider>,
    )

    expect(await screen.findByText('true:reviewer')).toBeInTheDocument()
  })

  it('checks passively for revoked sessions without renewing them', async () => {
    jest.useFakeTimers()
    const api = jest.spyOn(global, 'fetch').mockImplementation(async (input) => ({
      ok: input === '/api/session', status: input === '/api/session' ? 200 : 401,
      json: async () => ({ role: 'admin', permissions: [] }),
    }))
    render(<AuthProvider><SessionState /></AuthProvider>)
    await screen.findByText('true:admin')
    await act(async () => { jest.advanceTimersByTime(30_000) })
    expect(api).toHaveBeenCalledWith('/api/session?check=1', expect.anything())
    expect(screen.getByText('false:none')).toBeInTheDocument()
  })

  it('throttles activity refreshes and receives logout from a second tab', async () => {
    jest.useFakeTimers()
    const api = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, status: 200, json: async () => ({ role: 'user', permissions: [] }),
    })
    render(<AuthProvider><SessionState /></AuthProvider>)
    await screen.findByText('true:user')
    api.mockClear()
    await act(async () => {
      window.dispatchEvent(new Event('mousemove'))
      window.dispatchEvent(new Event('keydown'))
    })
    expect(api).toHaveBeenCalledTimes(1)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'from-the-top:session', newValue: JSON.stringify({ action: 'logout' }),
      }))
    })
    expect(screen.getByText('false:none')).toBeInTheDocument()
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('warns before timeout and accepts activity from another tab', async () => {
    jest.useFakeTimers()
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, status: 200, json: async () => ({ role: 'user', permissions: [] }),
    })
    render(<AuthProvider><SessionState /></AuthProvider>)
    await screen.findByText('true:user')
    await act(async () => { jest.advanceTimersByTime(15 * 60_000 - 20_000) })
    expect(screen.getByRole('alert')).toHaveTextContent('20 seconds')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'from-the-top:session', newValue: JSON.stringify({ action: 'activity', time: Date.now() }),
      }))
    })
    expect(screen.queryByRole('alert')).toBeNull()
    await act(async () => { jest.advanceTimersByTime(21_000) })
    expect(screen.getByText('true:user')).toBeVisible()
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
            permissions: ['users:read', 'roles:read'],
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
