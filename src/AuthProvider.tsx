import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth'

const inactivityTimeoutMs = 15 * 60_000
const inactivityWarningMs = inactivityTimeoutMs - 20_000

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

  const logout = useCallback(async () => {
    setWarningSeconds(null)

    try {
      await fetch('/api/logout', {
        method: 'POST',
        credentials: 'include',
      })
    } catch (error) {
      console.error('Unable to contact authentication server during logout:', error)
    }
    setSession({
      authenticated: false,
      role: null,
      permissions: [],
      loading: false,
      storageError: null,
    })
  }, [])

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
    if (!session.authenticated) {
      return
    }

    let timeoutId = window.setTimeout(logout, inactivityTimeoutMs)
    let warningTimeoutId: number
    let countdownIntervalId: number | undefined

    function startWarningCountdown() {
      setWarningSeconds(20)
      countdownIntervalId = window.setInterval(() => {
        setWarningSeconds((seconds) => {
          if (seconds === null || seconds <= 1) {
            return 0
          }
          return seconds - 1
        })
      }, 1_000)
    }

    warningTimeoutId = window.setTimeout(
      startWarningCountdown,
      inactivityWarningMs,
    )

    function resetInactivityTimer() {
      window.clearTimeout(timeoutId)
      window.clearTimeout(warningTimeoutId)
      if (countdownIntervalId !== undefined) {
        window.clearInterval(countdownIntervalId)
      }
      setWarningSeconds(null)
      timeoutId = window.setTimeout(logout, inactivityTimeoutMs)
      warningTimeoutId = window.setTimeout(
        startWarningCountdown,
        inactivityWarningMs,
      )
    }

    const activityEvents = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ] as const

    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, resetInactivityTimer, { passive: true })
    })

    return () => {
      window.clearTimeout(timeoutId)
      window.clearTimeout(warningTimeoutId)
      if (countdownIntervalId !== undefined) {
        window.clearInterval(countdownIntervalId)
      }
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, resetInactivityTimer)
      })
    }
  }, [logout, session.authenticated])

  return (
    <AuthContext.Provider value={{ ...session, login, logout }}>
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
