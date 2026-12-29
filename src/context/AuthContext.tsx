import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ApiError, hrisApi } from '@/lib/api'
import type { AuthUser, PermissionCode } from '@/types/auth'

interface AuthContextValue {
  user: AuthUser | null
  isAuthLoading: boolean
  isHealthOk: boolean
  hasUsers: boolean
  dbName: string
  healthError: string | null
  can: (permission: PermissionCode) => boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  recheckAuth: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true)
  const [isHealthOk, setIsHealthOk] = useState(false)
  const [hasUsers, setHasUsers] = useState(true)
  const [dbName, setDbName] = useState('nusahris')
  const [healthError, setHealthError] = useState<string | null>(null)

  const checkSession = useCallback(async () => {
    try {
      const health = await hrisApi.health()
      setIsHealthOk(health.ok)
      setHasUsers(health.hasUsers)
      setDbName(health.database)
      setHealthError(null)
    } catch (err) {
      setIsHealthOk(false)
      setHealthError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat terhubung ke server API / PostgreSQL.',
      )
      setUser(null)
      setIsAuthLoading(false)
      return
    }

    try {
      const meRes = await hrisApi.me()
      setUser(meRes.user)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null)
      } else {
        setUser(null)
      }
    } finally {
      setIsAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      if (!active) return
      await checkSession()
    })()
    return () => {
      active = false
    }
  }, [checkSession])

  const login = useCallback(async (email: string, password: string) => {
    const res = await hrisApi.login(email, password)
    setUser(res.user)
    setHasUsers(true)
    setIsHealthOk(true)
    setHealthError(null)
  }, [])

  const logout = useCallback(async () => {
    await hrisApi.logout().catch(() => undefined)
    setUser(null)
  }, [])

  const can = useCallback(
    (permission: PermissionCode) => {
      if (!user) return false
      return user.permissions.includes(permission)
    },
    [user],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthLoading,
      isHealthOk,
      hasUsers,
      dbName,
      healthError,
      can,
      login,
      logout,
      recheckAuth: checkSession,
    }),
    [
      user,
      isAuthLoading,
      isHealthOk,
      hasUsers,
      dbName,
      healthError,
      can,
      login,
      logout,
      checkSession,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>.')
  return ctx
}
