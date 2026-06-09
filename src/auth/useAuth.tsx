import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { checkCredentials } from './auth'

const STORAGE_KEY = 'sdcc-auth'

interface AuthState {
  isAuthenticated: boolean
  login: (email: string, password: string) => boolean
  logout: () => void
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  // Persist across refreshes for the session so a reload doesn't drop you to login.
  const [isAuthenticated, setAuthenticated] = useState<boolean>(
    () => sessionStorage.getItem(STORAGE_KEY) === '1',
  )

  const login = (email: string, password: string): boolean => {
    if (!checkCredentials(email, password)) return false
    sessionStorage.setItem(STORAGE_KEY, '1')
    setAuthenticated(true)
    return true
  }

  const logout = () => {
    sessionStorage.removeItem(STORAGE_KEY)
    setAuthenticated(false)
  }

  return <Ctx.Provider value={{ isAuthenticated, login, logout }}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
