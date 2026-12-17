import type { ReactNode } from 'react'
import PageHeader from './PageHeader'

type PageShellProps = {
  children: ReactNode
  contentClassName?: string
}

function PageShell({ children, contentClassName }: PageShellProps) {
  return (
    <main className="h-screen overflow-hidden bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8 sm:py-10">
      <div className="mx-auto h-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)]">
        <div className="flex h-full min-h-0 flex-col lg:flex-row">
          <PageHeader />
          <div
            className={`min-h-0 min-w-0 flex-1 overflow-y-auto ${
              contentClassName ?? ''
            }`}
          >
            {children}
          </div>
        </div>
      </div>
    </main>
  )
}

export default PageShell
