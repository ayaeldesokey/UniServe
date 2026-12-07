import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from './api'
import type { User } from './types'

interface AuthValue {
  user: User | null
  ready: boolean
  notice: string
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setUser: (u: User) => void
  replaceToken: (token: string, u: User) => void
}
const Ctx = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setUnauthorizedHandler(message => { setUser(null); setNotice(message) })
    if (!tokenStore.get()) { setReady(true); return }
    api.me().then(r => setUser(r.user)).catch(() => tokenStore.clear()).finally(() => setReady(true))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await api.login(email, password)
    tokenStore.set(r.token)
    setNotice('')
    setUser(r.user)
  }, [])

  const logout = useCallback(async () => {
    await api.logout()
    tokenStore.clear()
    setUser(null)
    setNotice('')
    window.location.hash = ''
  }, [])

  const replaceToken = useCallback((token: string, u: User) => { tokenStore.set(token); setUser(u) }, [])

  const value = useMemo(() => ({ user, ready, notice, login, logout, setUser, replaceToken }), [user, ready, notice, login, logout, replaceToken])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
