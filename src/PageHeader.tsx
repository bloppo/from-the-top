import { useState } from 'react'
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
import {
  Box,
  FileText,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from 'lucide-react'

const pages = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/page2', label: 'Page 2', icon: FileText },
  { path: '/page3', label: 'Page 3', icon: Box },
  { path: '/access-control', label: 'Access Control', icon: ShieldCheck },
] as const

function PageHeader() {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <Sidebar
      className={
        collapsed
          ? 'lg:w-16 lg:transition-[width] lg:duration-200'
          : 'lg:w-64 lg:transition-[width] lg:duration-200'
      }
    >
      <SidebarHeader className={collapsed ? 'justify-center px-3' : 'justify-between'}>
        {!collapsed && (
          <span className="font-semibold tracking-tight text-sidebar-foreground">
            from-the-top
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCollapsed((value) => !value)}
          className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <ToggleIcon />
        </Button>
      </SidebarHeader>
      <SidebarContent aria-label="Main navigation">
        <SidebarMenu>
          {pages.map(({ path, label, icon: Icon }) => (
            <SidebarMenuItem key={path}>
              <SidebarMenuButton
                asChild
                active={matchPath(path, pathname) !== null}
                className={
                  collapsed
                    ? 'justify-center [&>a]:justify-center [&>a]:px-0'
                    : undefined
                }
              >
                <Link to={path} title={collapsed ? label : undefined}>
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {!collapsed && <span className="ml-3">{label}</span>}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <Button
          type="button"
          variant="ghost"
          className={
            collapsed
              ? 'w-full justify-center px-0 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              : 'w-full justify-start text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
          }
          onClick={() => void logout()}
          title={collapsed ? 'Log out' : undefined}
        >
          <LogOut aria-hidden="true" className="size-4 shrink-0" />
          {!collapsed && <span className="ml-3">Log out</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  )
}

export default PageHeader
