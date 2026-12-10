import { createContext, useContext } from 'react'

export type AuthContextValue = {
  authenticated: boolean
  storageError: string | null
  login: () => boolean
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
