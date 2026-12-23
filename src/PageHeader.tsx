import { useState } from 'react'
import { Link, matchPath, useLocation } from 'react-router'
import { useAuth } from './auth'
import {
  Box,
  FileText,
  Home,
  LogOut,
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

  return (
    <aside className={`flex shrink-0 flex-col border-slate-200 bg-white p-4 max-lg:border-b lg:overflow-y-auto lg:border-r ${collapsed ? 'lg:w-20' : 'lg:w-56'}`}>
      <div className="flex items-center justify-between lg:h-12">
        {!collapsed && <span className="text-lg font-semibold">from-the-top</span>}
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
          className="rounded-md bg-blue-100 px-2 py-2 text-xs text-blue-800 hover:text-blue-950"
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
            <Icon size={18} aria-hidden="true" className="shrink-0" />
            {!collapsed && <span className="ml-3">{label}</span>}
          </Link>
        ))}
      </nav>
      <button
        type="button"
        aria-label="Log out"
        onClick={() => void logout()}
        className="mt-3 flex h-9 items-center justify-center rounded-md border border-slate-200 text-sm font-medium hover:bg-slate-50 lg:mt-auto"
      >
        <LogOut size={18} aria-hidden="true" className="shrink-0" />
        {!collapsed && <span className="ml-3">Log out</span>}
      </button>
    </aside>
  )
}

export default PageHeader
