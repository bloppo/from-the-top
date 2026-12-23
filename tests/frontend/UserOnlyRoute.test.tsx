import { render, screen } from '@testing-library/react'
import UserOnlyRoute from '../../src/UserOnlyRoute'

const mockUseAuth = jest.fn()
const mockNavigate = jest.fn()

jest.mock('react-router', () => {
  const actual = jest.requireActual('react-router')
  return {
    ...actual,
    Outlet: () => <p>Page 3</p>,
    useNavigate: () => mockNavigate,
    useLocation: () => ({ key: 'default' }),
  }
})

jest.mock('../../src/auth', () => ({
  useAuth: () => mockUseAuth(),
}))

describe('UserOnlyRoute', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('renders Page 3 for user roles', () => {
    mockUseAuth.mockReturnValue({ role: 'user' })

    render(<UserOnlyRoute />)

    expect(screen.getByText('Page 3')).toBeInTheDocument()
  })

  it('shows Access Denied to admins without redirecting', () => {
    mockUseAuth.mockReturnValue({ role: 'admin' })

    render(<UserOnlyRoute />)

    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Page 3')).not.toBeInTheDocument()
    screen.getByRole('button', { name: 'OK' }).click()
    expect(mockNavigate).toHaveBeenCalledWith('/page2', { replace: true })
  })
})
