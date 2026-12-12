import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Page2 from '../../src/Page2'

jest.mock('../../src/auth', () => ({
  useAuth: () => ({
    authenticated: true,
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
    jest.restoreAllMocks()
  })

  it('opens a modal only after a button is clicked', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      response({ message: 'Hello World!' }),
    )

    render(
      <MemoryRouter>
        <Page2 />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Latest server response: Hello World!')).toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Click Me' }))

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Hello from Codex',
    )
  })
})
