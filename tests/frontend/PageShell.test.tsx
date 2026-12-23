import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import ProtectedRoutes from '../../src/ProtectedRoutes'
import UserOnlyRoute from '../../src/UserOnlyRoute'
import NotFound from '../../src/NotFound'

const mockLogout = jest.fn()
const mockUseAuth = jest.fn()

jest.mock('../../src/auth', () => ({ useAuth: () => mockUseAuth() }))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  Outlet: () => {
    const { pathname } = jest.requireActual('react-router').useLocation()
    if (pathname === '/page3') return <UserOnlyRoute />
    if (pathname === '/page2') return <h1>Directory</h1>
    return <NotFound />
  },
  Navigate: ({ to }: { to: string }) => <p>Redirect to {to}</p>,
}))

function route(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <ProtectedRoutes />
    </MemoryRouter>
  )
}

it('keeps one sidebar and its collapsed state across protected routes', async () => {
  const user = userEvent.setup()
  mockUseAuth.mockReturnValue({ authenticated: true, loading: false, role: 'admin', logout: mockLogout })
  const { rerender } = render(route('/missing'))
  expect(screen.getByRole('heading', { name: 'Not Found' })).toBeVisible()
  const navigation = screen.getByRole('navigation')
  await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
  rerender(route('/page3'))
  expect(screen.getByRole('alertdialog')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page')
  rerender(route('/page2'))
  expect(screen.getByRole('heading', { name: 'Directory' })).toBeVisible()
  expect(screen.getByRole('navigation')).toBe(navigation)
  await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
  expect(screen.getByText('from-the-top')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Log out' }))
  expect(mockLogout).toHaveBeenCalledTimes(1)
})

it('redirects signed-out visitors without showing authenticated navigation', () => {
  mockUseAuth.mockReturnValue({ authenticated: false, loading: false })
  render(route('/page2'))
  expect(screen.getByText('Redirect to /login')).toBeVisible()
  expect(screen.queryByRole('navigation')).toBeNull()
})
