import type { ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import PageHeader from './PageHeader'

type PageHeadingProps = {
  title: string
  description: ReactNode
  children?: ReactNode
}

export function PageHeading({ title, description, children }: PageHeadingProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      {children}
    </header>
  )
}

export default function PageShell() {
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 lg:h-dvh lg:flex-row">
      <PageHeader />
      <main key={pathname} className="min-w-0 flex-1 p-4 sm:p-8 lg:overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
