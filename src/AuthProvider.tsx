import { useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth'

const storageKey = 'from-the-top-demo-auth'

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

  return (
    <AuthContext.Provider value={{ ...session, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export default AuthProvider
