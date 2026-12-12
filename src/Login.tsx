import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from './auth'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const { login, storageError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!username.trim() || !password.trim()) {
      setError('Enter a username and password.')
      return
    }

    setError('')
    if (await login(username.trim(), password)) {
      const state: unknown = location.state
      const from =
        typeof state === 'object' && state !== null && 'from' in state
          ? state.from
          : null
      const destination =
        typeof from === 'string' &&
        from.startsWith('/') &&
        !from.startsWith('//') &&
        !from.includes('\\')
          ? from
          : '/'
      void navigate(destination, { replace: true })
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f6fb] px-4 py-6 text-slate-600 sm:px-8">
      <div className="w-full max-w-md rounded-[2rem] border border-slate-200/80 bg-white px-6 py-10 shadow-[0_24px_80px_-40px_rgba(30,41,59,0.28)] sm:px-10">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
          Login
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Demo credentials: <code>demo</code> / <code>demo</code>.
        </p>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-slate-700">
              Username
            </label>
            <input
              id="username"
              autoComplete="username"
              autoFocus
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-950 focus:outline-2 focus:outline-offset-2 focus:outline-violet-600"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-950 focus:outline-2 focus:outline-offset-2 focus:outline-violet-600"
            />
          </div>
          {(error || storageError) && (
            <p role="alert" className="text-sm text-red-700">
              {error || storageError}
            </p>
          )}
          <button
            type="submit"
            className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
          >
            Login
          </button>
        </form>
      </div>
    </main>
  )
}