import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { PermissionRoute } from '../../src/ProtectedRoutes'
import { canAccess, loginDestination, pages } from '../../src/permissions'

const mockUseAuth = jest.fn()
jest.mock('../../src/auth', () => ({ useAuth: () => mockUseAuth() }))

it.each(pages)('checks each grant for $path independently of role name', (page) => {
  for (const permission of page.anyOf) {
    expect(canAccess(page, [permission])).toBe(true)
  }
  expect(canAccess(page, [])).toBe(false)
  mockUseAuth.mockReturnValue({ role: 'admin', permissions: [page.anyOf[0]] })
  render(<PermissionRoute page={page}><p>Allowed</p></PermissionRoute>)
  expect(screen.getByText('Allowed')).toBeVisible()
})

it('keeps a user with no page access on a denial notice without a redirect loop', () => {
  mockUseAuth.mockReturnValue({ role: 'admin', permissions: [] })
  render(
    <MemoryRouter>
      <PermissionRoute page={pages[0]}><p>Private content</p></PermissionRoute>
    </MemoryRouter>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('no assigned pages')
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.queryByText('Private content')).toBeNull()
})

it('returns to permitted pages and otherwise uses the first allowed page', () => {
  const permissions = ['page3:read', 'page2:read']
  expect(loginDestination('/page3?q=one#cube', permissions)).toBe('/page3?q=one#cube')
  for (const from of [undefined, '/', '/access-control', '//example.org', '/login', '/missing']) {
    expect(loginDestination(from, permissions)).toBe('/page2')
  }
  expect(loginDestination('/', ['audit:read'])).toBe('/access-control')
  expect(loginDestination(undefined, ['home:read'])).toBe('/')
})
