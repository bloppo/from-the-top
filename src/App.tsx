import { useState } from 'react'
import { PageHeading } from './PageShell'
import heroImg from './assets/hero.png'

const resources = [
  {
    title: 'Documentation',
    links: [['Explore Vite', 'https://vite.dev/'], ['Learn React', 'https://react.dev/']],
  },
  {
    title: 'Connect with the community',
    links: [
      ['GitHub', 'https://github.com/vitejs/vite'],
      ['Discord', 'https://chat.vite.dev/'],
      ['X', 'https://x.com/vite_js'],
      ['Bluesky', 'https://bsky.app/profile/vite.dev'],
    ],
  },
]

export function StarterContent() {
  const [count, setCount] = useState(0)
  return (
    <div className="mt-7 grid gap-6 md:grid-cols-2">
      <section className="page-card flex items-center justify-between gap-4 md:col-span-2">
        <div>
          <h2 className="text-xl font-semibold">Get started</h2>
          <p className="mt-1 text-sm text-slate-600">
            Edit <code>src/App.tsx</code> and save to test HMR.
          </p>
          <button type="button" className="action-primary mt-5" onClick={() => setCount(count + 1)}>
            Count is {count} +
          </button>
        </div>
        <img src={heroImg} alt="" className="hidden w-32 sm:block" />
      </section>
      {resources.map(({ title, links }) => (
        <section key={title} className="page-card">
          <h2 className="text-xl font-semibold">{title}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {links.map(([label, href]) => (
              <li key={href}>
                <a className="action-secondary" href={href} target="_blank" rel="noreferrer">{label}</a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export default function App() {
  return (
    <>
      <PageHeading title="Starter" description="React and Vite development resources." />
      <StarterContent />
    </>
  )
}
