import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Page2 from '../../src/Page2'

let mockPermissions = ['page2:read', 'users:read']

jest.mock('../../src/auth', () => ({
  useAuth: () => ({
    authenticated: true,
    permissions: mockPermissions,
    loading: false,
    storageError: null,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}))

describe('Page 2', () => {
  function response(body: unknown) {
    return {
      ok: true,
      status: 200,
      json: async () => body,
    }
  }

  afterEach(() => {
    mockPermissions = ['page2:read', 'users:read']
    jest.clearAllMocks()
    jest.restoreAllMocks()
  })

  it('opens a modal only after a button is clicked', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input) => {
        if (input === '/api/users') {
          return response([
            {
              username: 'neo4j-user',
              age: 42,
              name: 'Neo',
              position: 'Developer',
            },
            {
              username: 'second-user',
              age: 30,
              name: 'Second',
              position: 'Designer',
            },
          ])
        }

        return response({ message: 'Hello World!' })
      })

    render(
      <MemoryRouter>
        <Page2 />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Neo')).toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Click Me' }))

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Hello from Codex',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(screen.getByRole('button', { name: 'Goodbye' }))

    expect(await screen.findByRole('dialog')).toHaveTextContent('Hello World!')
    expect(fetchMock).toHaveBeenCalledWith('/api/hello', {
      credentials: 'include',
    })
  })

  it('shows an empty state when the users endpoint returns no users', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(response([]))

    render(
      <MemoryRouter>
        <Page2 />
      </MemoryRouter>,
    )

    expect(await screen.findByText('No users found.')).toBeInTheDocument()
  })

  it('shows an error when the users endpoint fails', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'Neo4j is unavailable' }),
    })

    render(
      <MemoryRouter>
        <Page2 />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Unable to load users.')).toBeInTheDocument()
  })

  it('does not fetch or show the user directory without users:read', () => {
    mockPermissions = ['page2:read']
    const fetchMock = jest.spyOn(global, 'fetch').mockClear()
    render(<MemoryRouter><Page2 /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Click Me' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Users' })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
