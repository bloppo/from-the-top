import { useState, type ReactNode } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import PageHeader from './PageHeader'

type StarterPageProps = {
  layout?: 'grid' | 'flex'
  children?: ReactNode
}

export function StarterPage({
  layout = 'grid',
  children,
}: StarterPageProps) {
  const [count, setCount] = useState(0)
  const isFlexLayout = layout === 'flex'

  return (
    <main className="h-screen overflow-hidden bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8 sm:py-10">
      <div className="mx-auto h-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)]">
        <div className="flex h-full min-h-0 flex-col lg:flex-row">
          <PageHeader />
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <section
              className={`relative items-center gap-10 overflow-hidden px-6 py-12 sm:px-10 sm:py-16 lg:gap-8 lg:px-16 lg:py-20 ${
                isFlexLayout
                  ? 'flex flex-col lg:flex-row'
                  : 'grid lg:grid-cols-[1.05fr_0.95fr]'
              }`}
            >
          <div className="pointer-events-none absolute -left-24 -top-32 size-80 rounded-full bg-violet-100/70 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 right-0 size-96 rounded-full bg-cyan-100/60 blur-3xl" />

          <div className="relative z-10 max-w-xl">
            <h1 className="text-5xl font-semibold tracking-[-0.06em] text-slate-950 sm:text-6xl">
              Get started
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Edit{' '}
              <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[0.88em] text-slate-800">
                src/App.tsx
              </code>{' '}
              and save to test{' '}
              <code className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[0.88em] text-slate-800">
                HMR
              </code>
            </p>
            <button
              type="button"
              className="mt-8 inline-flex items-center gap-3 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-300/60 transition hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
              onClick={() => setCount((count) => count + 1)}
            >
              Count is {count}
              <span aria-hidden="true" className="text-lg leading-none text-violet-300">
                +
              </span>
            </button>
            {children}
          </div>

          <div className="relative mx-auto flex min-h-64 w-full max-w-md items-center justify-center sm:min-h-80">
            <div className="absolute inset-8 rounded-[2.5rem] border border-white/80 bg-gradient-to-br from-violet-100 via-white to-cyan-100 shadow-[0_24px_60px_-32px_rgba(99,102,241,0.5)]" />
            <div className="absolute inset-8 rounded-[2.5rem] bg-[radial-gradient(circle_at_1px_1px,rgba(148,163,184,0.22)_1px,transparent_0)] bg-[length:20px_20px]" />
            <img
              src={heroImg}
              className="relative z-10 h-48 w-auto sm:h-56"
              width="170"
              height="179"
              alt=""
            />
            <img
              src={reactLogo}
              className="absolute left-[27%] top-[25%] z-20 h-8 w-auto drop-shadow-md sm:h-10"
              alt="React logo"
            />
            <img
              src={viteLogo}
              className="absolute bottom-[24%] right-[25%] z-20 h-8 w-auto drop-shadow-md sm:h-10"
              alt="Vite logo"
            />
          </div>
            </section>

            <section
              aria-label="Resources and community"
              className={`border-t border-slate-100 ${
                isFlexLayout
                  ? 'flex flex-col md:flex-row'
                  : 'grid md:grid-cols-2'
              }`}
            >
          <div
            className={`p-6 sm:p-10 lg:p-12 ${
              isFlexLayout ? 'flex-1' : ''
            }`}
          >
            <div className="mb-6 grid size-11 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <svg className="size-5" role="presentation" aria-hidden="true">
                <use href="/icons.svg#documentation-icon"></use>
              </svg>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-950">
              Documentation
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Your questions, answered
            </p>
            <ul className="mt-7 flex flex-wrap gap-3">
              <li>
                <a
                  href="https://vite.dev/"
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                >
                  <img className="h-5 w-auto" src={viteLogo} alt="" />
                  Explore Vite
                  <span className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-600">
                    &rarr;
                  </span>
                </a>
              </li>
              <li>
                <a
                  href="https://react.dev/"
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                >
                  <img className="h-5 w-auto" src={reactLogo} alt="" />
                  Learn more
                  <span className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-600">
                    &rarr;
                  </span>
                </a>
              </li>
            </ul>
          </div>

          <div
            className={`border-t border-slate-100 p-6 sm:p-10 md:border-l md:border-t-0 lg:p-12 ${
              isFlexLayout ? 'flex-1' : ''
            }`}
          >
            <div className="mb-6 grid size-11 place-items-center rounded-2xl bg-cyan-50 text-cyan-700">
              <svg className="size-5" role="presentation" aria-hidden="true">
                <use href="/icons.svg#social-icon"></use>
              </svg>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-950">
              Connect with us
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Join the Vite community
            </p>
            <ul className="mt-7 flex flex-wrap gap-3">
              <li>
                <a
                  href="https://github.com/vitejs/vite"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
                >
                  <svg className="size-5" role="presentation" aria-hidden="true">
                    <use href="/icons.svg#github-icon"></use>
                  </svg>
                  GitHub
                </a>
              </li>
              <li>
                <a
                  href="https://chat.vite.dev/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
                >
                  <svg className="size-5" role="presentation" aria-hidden="true">
                    <use href="/icons.svg#discord-icon"></use>
                  </svg>
                  Discord
                </a>
              </li>
              <li>
                <a
                  href="https://x.com/vite_js"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
                >
                  <svg className="size-5" role="presentation" aria-hidden="true">
                    <use href="/icons.svg#x-icon"></use>
                  </svg>
                  X.com
                </a>
              </li>
              <li>
                <a
                  href="https://bsky.app/profile/vite.dev"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
                >
                  <svg className="size-5" role="presentation" aria-hidden="true">
                    <use href="/icons.svg#bluesky-icon"></use>
                  </svg>
                  Bluesky
                </a>
              </li>
            </ul>
          </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}

function App() {
  return <StarterPage />
}

export default App
