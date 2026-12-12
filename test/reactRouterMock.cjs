const React = require('react')

const RouterContext = React.createContext({ pathname: '/' })

function MemoryRouter({ children, initialEntries = ['/'] }) {
  return React.createElement(
    RouterContext.Provider,
    { value: { pathname: initialEntries[0] } },
    children,
  )
}

function Link({ to, children, ...props }) {
  return React.createElement('a', { href: to, ...props }, children)
}

function useLocation() {
  return React.useContext(RouterContext)
}

function useNavigate() {
  return () => undefined
}

function matchPath(pattern, pathname) {
  return pattern === pathname ? { pattern } : null
}

module.exports = {
  Link,
  MemoryRouter,
  matchPath,
  useLocation,
  useNavigate,
}
