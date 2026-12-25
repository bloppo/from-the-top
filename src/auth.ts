import { createContext, useContext } from 'react'

export type AuthContextValue = {
  authenticated: boolean
  role: string | null
  permissions: string[]
  loading: boolean
  storageError: string | null
  login: (username: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
  endSession: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

export async function authenticatedFetch(path: string, options: RequestInit = {}) {
  const response = await fetch(path, { ...options, credentials: 'include' })
  if (response.status === 401 && !options.signal?.aborted) {
    window.dispatchEvent(new Event('session-expired'))
  }
  return response
}
