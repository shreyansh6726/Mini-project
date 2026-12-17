import { useCallback, useEffect, useMemo, useState } from 'react'
import { clearSession, get, post } from '../services/api'
import { AuthContext } from './auth-context.js'


function saveSession(data) {
  localStorage.setItem('accessToken', data.accessToken)
  localStorage.setItem('refreshToken', data.refreshToken)
  localStorage.setItem('user', JSON.stringify(data.user))
  localStorage.setItem('role', data.role)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null') } catch { return null }
  })
  const [role, setRole] = useState(() => localStorage.getItem('role'))
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('accessToken') || localStorage.getItem('refreshToken')))
  const isAuthenticated = Boolean(user && localStorage.getItem('accessToken'))

  const setProfileUser = useCallback((nextUser) => {
    setUser(nextUser)
    localStorage.setItem('user', JSON.stringify(nextUser))
  }, [])

  const refreshProfile = useCallback(async () => {
    const result = await get('/auth/me')
    setProfileUser(result.data.user)
    setRole(result.data.role)
    localStorage.setItem('role', result.data.role)
    return result.data.user
  }, [setProfileUser])

  useEffect(() => {
    if (!loading) return
    let active = true
    Promise.resolve()
      .then(refreshProfile)
      .catch(() => {
        if (!active) return
        clearSession()
        setUser(null)
        setRole(null)
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [loading, refreshProfile])

  const establishSession = useCallback((data) => {
    saveSession(data)
    setUser(data.user)
    setRole(data.role)
    return data.role
  }, [])

  const login = useCallback(async (credentials) => {
    const result = await post('/auth/login', credentials)
    return establishSession(result.data)
  }, [establishSession])

  const register = useCallback(async (details) => {
    const result = await post('/auth/register', details)
    return establishSession(result.data)
  }, [establishSession])

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('accessToken')) await post('/auth/logout', {})
    } finally {
      clearSession()
      setUser(null)
      setRole(null)
    }
  }, [])

  const value = useMemo(() => ({
    user, role, isAuthenticated, loading, login, register, logout, refreshProfile, setProfileUser,
  }), [user, role, isAuthenticated, loading, login, register, logout, refreshProfile, setProfileUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

