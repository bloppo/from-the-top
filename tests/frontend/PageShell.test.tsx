import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import ProtectedRoutes from '../../src/ProtectedRoutes'
import { PermissionRoute } from '../../src/ProtectedRoutes'
import { pages } from '../../src/permissions'
import Page7 from '../../src/Page7'
import Page6 from '../../src/Page6'
import Page5 from '../../src/Page5'
import Page4 from '../../src/Page4'
import NotFound from '../../src/NotFound'

const mockLogout = jest.fn()
const mockUseAuth = jest.fn()

jest.mock('../../src/auth', () => ({ useAuth: () => mockUseAuth() }))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  Outlet: () => {
    const { pathname } = jest.requireActual('react-router').useLocation()
    const page = pages.find((entry) => entry.path === pathname)
    if (page?.path === '/page5') return <PermissionRoute page={page}><Page5 /></PermissionRoute>
    if (page?.path === '/page6') return <PermissionRoute page={page}><Page6 /></PermissionRoute>
    if (page?.path === '/page7') return <PermissionRoute page={page}><Page7 /></PermissionRoute>
    if (page) return <PermissionRoute page={page}>{pathname === '/page4' ? <Page4 /> : <h1>{page.label}</h1>}</PermissionRoute>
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
  mockUseAuth.mockReturnValue({ authenticated: true, loading: false, role: 'admin', permissions: ['page2:read', 'page3:read'], logout: mockLogout })
  const { rerender } = render(route('/missing'))
  expect(screen.getByRole('heading', { name: 'Not Found' })).toBeVisible()
  const navigation = screen.getByRole('navigation')
  await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
  rerender(route('/page3'))
  expect(screen.getByRole('heading', { name: 'Page 3' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page')
  rerender(route('/page2'))
  expect(screen.getByRole('heading', { name: 'Page 2' })).toBeVisible()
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

it('shows only authorized links and rejects a direct URL for a custom role', () => {
  mockUseAuth.mockReturnValue({
    authenticated: true, loading: false, role: 'reviewer', permissions: ['audit:read'], logout: mockLogout,
  })
  render(route('/page2'))
  expect(screen.getByRole('link', { name: 'Access Control' })).toHaveAttribute('href', '/access-control')
  expect(screen.queryByRole('link', { name: 'Home' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Page 2' })).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.getByRole('link', { name: 'Go to Access Control' })).toHaveAttribute('href', '/access-control')
})

it('guards Page 4 and places it immediately after Page 3', () => {
  const session = { authenticated: true, loading: false, role: 'user', logout: mockLogout }
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page3:read'] })
  const { rerender } = render(route('/page4'))
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.queryByRole('link', { name: 'Page 4' })).toBeNull()
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page3:read', 'page4:read'] })
  rerender(route('/page4'))
  expect(screen.getByRole('heading', { name: 'Page 4 Ho !' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Page 3' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'Page 4' }))
})

it('guards Blackjack and places it immediately after Page 4', () => {
  const session = { authenticated: true, loading: false, role: 'admin', logout: mockLogout }
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page4:read'] })
  const { rerender } = render(route('/page5'))
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.queryByRole('link', { name: 'Blackjack' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Deal $50' })).toBeNull()
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page4:read', 'page5:read'] })
  rerender(route('/page5'))
  expect(screen.getByRole('heading', { name: 'Blackjack' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Deal $50' })).toBeEnabled()
  expect(screen.getByRole('link', { name: 'Page 4' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'Blackjack' }))
})

it('guards Checkers and places it immediately after Blackjack', () => {
  const session = { authenticated: true, loading: false, role: 'user', logout: mockLogout }
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page5:read'] })
  const { rerender } = render(route('/page6'))
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.queryByRole('link', { name: 'Checkers' })).toBeNull()
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page5:read', 'page6:read'] })
  rerender(route('/page6'))
  expect(screen.getByRole('heading', { name: 'Checkers' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Blackjack' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'Checkers' }))
})

it('guards Solitaire and places it immediately after Checkers', () => {
  const session = { authenticated: true, loading: false, role: 'user', logout: mockLogout }
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page6:read'] })
  const { rerender } = render(route('/page7'))
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.queryByRole('link', { name: 'Solitaire' })).toBeNull()
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page6:read', 'page7:read'] })
  rerender(route('/page7'))
  expect(screen.getByRole('heading', { name: 'Solitaire' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Checkers' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'Solitaire' }))
})

it('shows Sculpture Designer after ER Designer only with permission', () => {
  const session = { authenticated: true, loading: false, role: 'editor', logout: mockLogout }
  mockUseAuth.mockReturnValue({ ...session, permissions: ['erd:read'] })
  const { rerender } = render(route('/page10'))
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.queryByRole('link', { name: 'Sculpture Designer' })).toBeNull()
  mockUseAuth.mockReturnValue({ ...session, permissions: ['erd:read', 'sculpture:read'] })
  rerender(route('/page10'))
  expect(screen.getByRole('link', { name: 'ER Designer' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'Sculpture Designer' }))
})

it('places ER Designer after Domain Designer for authorized readers', () => {
  mockUseAuth.mockReturnValue({ authenticated: true, loading: false, permissions: ['designer:read', 'erd:read'], logout: mockLogout })
  render(route('/page9'))
  expect(screen.getByRole('link', { name: 'Domain Designer' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'ER Designer' }))
})

it('guards Domain Designer and lists it immediately after Solitaire', () => {
  const session = { authenticated: true, loading: false, role: 'editor', logout: mockLogout }
  mockUseAuth.mockReturnValue({ ...session, permissions: ['designer:create'] })
  const { rerender } = render(route('/page8'))
  expect(screen.getByRole('alert')).toHaveTextContent('Access Denied')
  expect(screen.queryByRole('link', { name: 'Domain Designer' })).toBeNull()
  mockUseAuth.mockReturnValue({ ...session, permissions: ['page7:read', 'designer:read'] })
  rerender(route('/page8'))
  expect(screen.getByRole('heading', { name: 'Domain Designer' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Solitaire' }).nextElementSibling)
    .toBe(screen.getByRole('link', { name: 'Domain Designer' }))
})
