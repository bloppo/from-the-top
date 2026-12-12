import { Link, matchPath, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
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
    <Sidebar>
      <SidebarHeader>
        <span className="font-semibold tracking-tight text-sidebar-foreground">
          from-the-top
        </span>
      </SidebarHeader>
      <SidebarContent aria-label="Main navigation">
        <SidebarMenu>
          {pages.map(({ path, label }) => (
            <SidebarMenuItem key={path}>
              <SidebarMenuButton
                asChild
                active={matchPath(path, pathname) !== null}
              >
                <Link to={path}>{label}</Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <Button
          type="button"
          variant="ghost"
          className="w-full justify-start text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={() => void logout()}
        >
          Log out
        </Button>
      </SidebarFooter>
    </Sidebar>
  )
}

export default PageHeader
