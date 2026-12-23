import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { loginDestination } from './permissions'
import { useAuth } from './auth'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const { authenticated, permissions, login, storageError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!authenticated) return
    const state: unknown = location.state
    const from = typeof state === 'object' && state !== null && 'from' in state ? state.from : null
    void navigate(loginDestination(from, permissions), { replace: true })
  }, [authenticated, permissions, location.state, navigate])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!username.trim() || !password.trim()) {
      setError('Enter a username and password.')
      return
    }

    setError('')
    await login(username.trim(), password)
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 p-4 text-slate-900">
      <div className="page-card w-full max-w-md">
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
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:outline-slate-700"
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
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:outline-slate-700"
            />
          </div>
          {(error || storageError) && (
            <p role="alert" className="text-sm text-red-700">
              {error || storageError}
            </p>
          )}
          <button
            type="submit"
            className="action-primary w-full"
          >
            Login
          </button>
        </form>
      </div>
    </main>
  )
}