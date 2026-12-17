import { createContext, useContext } from 'react'

export type AuthContextValue = {
  authenticated: boolean
  role: 'admin' | 'user' | null
  permissions: string[]
  loading: boolean
  storageError: string | null
  login: (username: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
