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

function PageHeader({ fullWidth = false }: { fullWidth?: boolean } = {}) {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  if (fullWidth) {
    return (
      <aside className={`flex shrink-0 flex-col border-slate-200 bg-white p-4 max-lg:border-b lg:border-r ${collapsed ? 'lg:w-20' : 'lg:w-56'}`}>
        <div className="flex items-center justify-between lg:h-12">
          {!collapsed && <span className="text-lg font-semibold">from-the-top</span>}
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
            className="py-2 text-xs text-slate-600 hover:text-slate-950"
          >
            {collapsed ? 'Expand' : 'Collapse'}
          </button>
        </div>
        <nav aria-label="Main navigation" className="mt-2 flex flex-wrap gap-2 lg:flex-col">
          {pages.map(({ path, label, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              title={label}
              aria-label={label}
              aria-current={matchPath(path, pathname) ? 'page' : undefined}
              className="flex h-[42px] items-center rounded-md px-3 text-sm text-slate-600 hover:bg-slate-50 aria-[current=page]:bg-slate-100 aria-[current=page]:font-semibold aria-[current=page]:text-slate-900"
            >
              {collapsed ? <Icon size={18} /> : label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          aria-label="Log out"
          onClick={() => void logout()}
          className="mt-3 flex h-9 items-center justify-center rounded-md border border-slate-200 text-sm font-medium hover:bg-slate-50 lg:mt-auto"
        >
          {collapsed ? <LogOut size={18} /> : 'Log out'}
        </button>
      </aside>
    )
  }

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
