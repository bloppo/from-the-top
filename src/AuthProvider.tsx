import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth'

const inactivityTimeoutMs = 15 * 60_000
const syncKey = 'from-the-top:session'
const refreshIntervalMs = 15_000

function notifyTabs(action: 'logout' | 'login' | 'activity') {
  try {
    localStorage.setItem(syncKey, JSON.stringify({ action, time: Date.now() }))
  } catch {
    // The passive server check still works when storage is blocked.
  }
}

function parseRole(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function parsePermissions(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((permission): permission is string => typeof permission === 'string')
    : []
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState({
    authenticated: false,
    role: null as string | null,
    permissions: [] as string[],
    loading: true,
    storageError: null as string | null,
  })
  const [warningSeconds, setWarningSeconds] = useState<number | null>(null)

  const initialSessionCheck = useRef<AbortController | null>(null)

  const login = useCallback(async (username: string, password: string) => {
    // A slow session lookup must not replace the grants from a newer login.
    initialSessionCheck.current?.abort()
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!response.ok) {
        setSession((current) => ({
          ...current,
          authenticated: false,
          loading: false,
          storageError: 'Invalid username or password.',
        }))
        return false
      }

      const data: unknown = await response.json()
      const role =
        typeof data === 'object' && data !== null && 'role' in data
          ? parseRole(data.role)
          : null
      const permissions =
        typeof data === 'object' && data !== null && 'permissions' in data
          ? parsePermissions(data.permissions)
          : []

      setSession({
        authenticated: true,
        role,
        permissions,
        loading: false,
        storageError: null,
      })
      notifyTabs('login')
      return true
    } catch (error) {
      console.error('Unable to contact authentication server:', error)
      setSession((current) => ({
        ...current,
        authenticated: false,
        loading: false,
        storageError: 'Unable to contact the authentication server.',
      }))
      return false
    }
  }, [])

  const resetSession = useCallback(() => {
    initialSessionCheck.current?.abort()
    setWarningSeconds(null)
    setSession({
      authenticated: false, role: null, permissions: [], loading: false, storageError: null,
    })
  }, [])

  const endSession = useCallback(() => {
    resetSession()
    notifyTabs('logout')
  }, [resetSession])

  const logout = useCallback(async () => {
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'include' })
    } catch (error) {
      console.error('Unable to contact authentication server during logout:', error)
    }
    endSession()
  }, [endSession])

  useEffect(() => {
    const controller = new AbortController()
    initialSessionCheck.current = controller
    fetch('/api/session', { credentials: 'include', signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) {
          return
        }

        if (!response.ok) {
          setSession({
            authenticated: false,
            role: null,
            permissions: [],
            loading: false,
            storageError: null,
          })
          return
        }

        return response.json().then((data: unknown) => {
          if (controller.signal.aborted) return
          const role =
            typeof data === 'object' && data !== null && 'role' in data
              ? parseRole(data.role)
              : null
          const permissions =
            typeof data === 'object' && data !== null && 'permissions' in data
              ? parsePermissions(data.permissions)
              : []
          setSession({
            authenticated: true,
            role,
            permissions,
            loading: false,
            storageError: null,
          })
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        console.error('Unable to check authentication session:', error)
        setSession({
          authenticated: false,
          role: null,
          permissions: [],
          loading: false,
          storageError: 'Unable to contact the authentication server.',
        })
      })

    return () => {
      controller.abort()
    }
  }, [])

  useEffect(() => {
    if (!session.authenticated) return
    const controller = new AbortController()
    const { signal } = controller
    let deadline = Date.now() + inactivityTimeoutMs
    let lastRefresh = 0
    let pending = false
    let warning: number
    let countdown: number | undefined
    let expiry: number
    let trailing: number | undefined

    function schedule(until: number) {
      deadline = until
      window.clearTimeout(warning)
      window.clearTimeout(expiry)
      window.clearInterval(countdown)
      setWarningSeconds(null)
      const remaining = deadline - Date.now()
      warning = window.setTimeout(() => {
        const update = () => setWarningSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
        update()
        countdown = window.setInterval(update, 1000)
      }, Math.max(0, remaining - 20_000))
      expiry = window.setTimeout(() => void logout(), Math.max(0, remaining))
    }

    async function check(refresh: boolean) {
      if (signal.aborted || pending) return
      if (refresh) {
        lastRefresh = Date.now()
        pending = true
      }
      const started = Date.now()
      try {
        const response = await fetch(refresh ? '/api/session' : '/api/session?check=1', {
          credentials: 'include', signal,
        })
        if (signal.aborted) return
        if (response.status === 401) {
          endSession()
          return
        }
        if (!response.ok) return
        const remaining = response.headers?.get('X-Session-Remaining-Ms')
        const until = remaining != null
          ? started + Math.min(Number(remaining), inactivityTimeoutMs)
          : refresh ? started + inactivityTimeoutMs : 0
        if (until > deadline) schedule(until)
        if (refresh) notifyTabs('activity')
      } catch {
        // A failed check never extends the local deadline.
      } finally {
        if (refresh) pending = false
      }
    }

    function activity() {
      if (Date.now() >= deadline) return
      const wait = lastRefresh + refreshIntervalMs - Date.now()
      if (wait <= 0) {
        window.clearTimeout(trailing)
        trailing = undefined
        void check(true)
      } else if (trailing === undefined) {
        trailing = window.setTimeout(() => {
          trailing = undefined
          void check(true)
        }, wait)
      }
    }

    function sync(event: StorageEvent) {
      if (event.key !== syncKey || !event.newValue) return
      try {
        const { action, time } = JSON.parse(event.newValue)
        if (action === 'logout') resetSession()
        if (action === 'login') window.location.reload()
        if (action === 'activity' && Number.isFinite(time) && time <= Date.now() &&
          time + inactivityTimeoutMs > deadline) schedule(time + inactivityTimeoutMs)
      } catch {
        // Ignore invalid storage messages.
      }
    }

    function onVisibility() {
      if (!document.hidden) void check(false)
    }

    schedule(deadline)
    const poll = window.setInterval(() => void check(false), 30_000)
    for (const name of ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll']) {
      window.addEventListener(name, activity, { passive: true, capture: true, signal })
    }
    document.addEventListener('visibilitychange', onVisibility, { signal })
    window.addEventListener('storage', sync, { signal })
    window.addEventListener('session-expired', endSession, { signal })
    return () => {
      controller.abort()
      window.clearInterval(poll)
      window.clearTimeout(trailing)
      window.clearTimeout(expiry)
      window.clearTimeout(warning)
      window.clearInterval(countdown)
    }
  }, [logout, resetSession, endSession, session.authenticated])

  return (
    <AuthContext.Provider value={{ ...session, login, logout, endSession }}>
      {children}
      {warningSeconds !== null && session.authenticated && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed inset-x-4 bottom-4 z-50 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm font-medium text-amber-950 shadow-lg sm:inset-x-auto sm:right-6 sm:max-w-sm"
        >
          You will be logged out in {warningSeconds} second
          {warningSeconds === 1 ? '' : 's'} due to inactivity.
        </div>
      )}
    </AuthContext.Provider>
  )
}

export default AuthProvider
