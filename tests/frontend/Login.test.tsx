import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import AuthProvider from '../../src/AuthProvider'
import Login from '../../src/Login'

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

  it('submits credentials to the backend', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input) => {
        if (input === '/api/session') {
          return response(401)
        }

        return response(200, {
          username: 'demo',
          role: 'admin',
          permissions: ['users:read', 'access-control:read'],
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
