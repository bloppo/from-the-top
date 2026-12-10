import { Link } from 'react-router'

type PageHeaderProps = {
  currentPage: 'home' | 'page2' | 'page3'
}

const pages = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'page2', path: '/page2', label: 'Page 2' },
  { id: 'page3', path: '/page3', label: 'Page 3' },
] as const

function PageHeader({ currentPage }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4 sm:px-10">
      <span className="font-semibold tracking-tight text-slate-950">
        from-the-top
      </span>
      <nav aria-label="Main navigation" className="flex items-center gap-2">
        {pages.map((page) => (
          <Link
            key={page.id}
            to={page.path}
            aria-current={currentPage === page.id ? 'page' : undefined}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              currentPage === page.id
                ? 'bg-violet-50 text-violet-700'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {page.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}

export default PageHeader
