import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import AuthProvider from '../../src/AuthProvider'
import Login from '../../src/Login'

const mockNavigate = jest.fn()
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}))

function renderLogin() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Login', () => {
  function response(status: number, body?: unknown) {
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    }
  }

  afterEach(() => {
    jest.clearAllMocks()
    jest.restoreAllMocks()
  })

  it('requires both username and password', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(response(401))
    renderLogin()

    fireEvent.click(screen.getByRole('button', { name: 'Login' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a username and password.',
    )
  })

  it('uses fresh login permissions even when the initial session check is pending', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, options) => {
        if (input === '/api/session') {
          return new Promise<never>((_, reject) => {
            options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
          })
        }

        return response(200, {
          username: 'demo',
          role: 'reviewer',
          permissions: ['audit:read'],
        })
      })

    renderLogin()
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'demo' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'demo' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Login' }))

    await waitFor(() => {
      expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
      expect(mockNavigate).toHaveBeenCalledWith('/access-control', { replace: true })
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/login',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ username: 'demo', password: 'demo' }),
        }),
      )
    })
  })
})
