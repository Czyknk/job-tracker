import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError, setSessionHandler } from '../../shared/api/http'
import { AuthContext, type AuthContextValue } from './authContext'
import { changePassword, getCurrentUser, login, logout, refreshAccessToken } from './authApi'
import type { AuthUser } from './authTypes'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [passwordChanged, setPasswordChanged] = useState(false)
  // The latest token, readable from the session handler without waiting for a re-render
  const tokenRef = useRef<string | null>(null)

  function applyToken(token: string | null) {
    tokenRef.current = token
    setAccessToken(token)
  }

  useEffect(() => {
    let active = true

    refreshAccessToken()
      .then(async (tokenResponse) => {
        if (!active) return
        applyToken(tokenResponse.accessToken)
        const currentUser = await getCurrentUser(tokenResponse.accessToken)
        if (active) setUser({
          id: currentUser.id,
          email: currentUser.email,
          role: currentUser.role,
        })
      })
      .catch((error: unknown) => {
        if (!active) return
        if (!(error instanceof ApiError) || error.status !== 401) {
          console.error('Session refresh failed', error)
        }
        applyToken(null)
        setUser(null)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Renews an expired access token for apiFetch. Concurrent 401s share one refresh (refreshAccessToken is
  // deduplicated), and a request that still used an older token just retries with the current one.
  useEffect(() => {
    setSessionHandler({
      renew: async (expiredToken) => {
        if (tokenRef.current && tokenRef.current !== expiredToken) {
          return tokenRef.current
        }
        try {
          const tokenResponse = await refreshAccessToken()
          applyToken(tokenResponse.accessToken)
          return tokenResponse.accessToken
        } catch {
          // The refresh cookie is gone or revoked: end the session, ProtectedRoute sends the user to /login
          applyToken(null)
          setUser(null)
          return null
        }
      },
    })
    return () => setSessionHandler(null)
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    accessToken,
    user,
    canWrite: user?.role === 'ADMIN',
    isDemo: user?.role === 'DEMO',
    isLoading,
    passwordChanged,
    login: async (request) => {
      setPasswordChanged(false)
      const tokenResponse = await login(request)
      applyToken(tokenResponse.accessToken)
      const currentUser = await getCurrentUser(tokenResponse.accessToken)
      setUser({
        id: currentUser.id,
        email: currentUser.email,
        role: currentUser.role,
      })
    },
    logout: async () => {
      try {
        await logout()
      } finally {
        applyToken(null)
        setUser(null)
      }
    },
    changePassword: async (request) => {
      if (!accessToken) throw new Error('No active session')
      await changePassword(request, accessToken)
      setPasswordChanged(true)
      applyToken(null)
      setUser(null)
    },
  }), [accessToken, user, isLoading, passwordChanged])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
