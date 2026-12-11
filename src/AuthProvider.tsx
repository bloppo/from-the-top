import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth'

const storageKey = 'from-the-top-demo-auth'
const inactivityTimeoutMs = 60_000
const inactivityWarningMs = inactivityTimeoutMs - 20_000

function readSession() {
  try {
    return {
      authenticated: sessionStorage.getItem(storageKey) === 'signed-in',
      storageError: null as string | null,
    }
  } catch (error) {
    console.error('Unable to read demo session:', error)
    return {
      authenticated: false,
      storageError: 'Session storage is unavailable. Enable it to use demo login.',
    }
  }
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession)
  const [warningSeconds, setWarningSeconds] = useState<number | null>(null)

  function login() {
    try {
      sessionStorage.setItem(storageKey, 'signed-in')
      setSession({ authenticated: true, storageError: null })
      return true
    } catch (error) {
      console.error('Unable to save demo session:', error)
      setSession({
        authenticated: false,
        storageError: 'Unable to save the demo session. Check your browser storage settings.',
      })
      return false
    }
  }

  function logout() {
    setWarningSeconds(null)
    try {
      sessionStorage.removeItem(storageKey)
      setSession({ authenticated: false, storageError: null })
    } catch (error) {
      console.error('Unable to clear demo session:', error)
      setSession({
        authenticated: false,
        storageError: "Unable to clear the demo session. Clear this site's session storage before refreshing.",
      })
    }
  }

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
  }, [session.authenticated])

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
