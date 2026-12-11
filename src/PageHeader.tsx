import { Link, matchPath, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from '@/components/ui/navigation-menu'
import { useAuth } from './auth'

const pages = [
  { path: '/', label: 'Home' },
  { path: '/page2', label: 'Page 2' },
  { path: '/page3', label: 'Page 3' },
] as const

function PageHeader() {
  const { logout } = useAuth()
  const { pathname } = useLocation()

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4 sm:px-10">
      <span className="font-semibold tracking-tight text-slate-950">
        from-the-top
      </span>
      <NavigationMenu
        aria-label="Main navigation"
        viewport={false}
        className="ml-auto min-w-0"
      >
        <NavigationMenuList className="flex-wrap justify-end gap-1">
          {pages.map(({ path, label }) => (
            <NavigationMenuItem key={path}>
              <NavigationMenuLink
                asChild
                active={matchPath(path, pathname) !== null}
                className="px-3 font-medium whitespace-nowrap text-slate-600 data-active:bg-violet-100 data-active:text-violet-800 data-active:hover:bg-violet-200 data-active:focus:bg-violet-200"
              >
                <Link to={path}>{label}</Link>
              </NavigationMenuLink>
            </NavigationMenuItem>
          ))}
          <NavigationMenuItem>
            <Button type="button" variant="ghost" onClick={logout}>
              Log out
            </Button>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </header>
  )
}

export default PageHeader
