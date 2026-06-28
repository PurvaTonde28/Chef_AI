/**
 * Auth Context
 * Provides authentication state and actions app-wide.
 * Persists token and user to localStorage.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true) // initial auth check

  // Load persisted auth on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('auth_token')
    const savedUser = localStorage.getItem('auth_user')
    if (savedToken && savedUser) {
      try {
        setToken(savedToken)
        setUser(JSON.parse(savedUser))
      } catch {
        localStorage.removeItem('auth_token')
        localStorage.removeItem('auth_user')
      }
    }
    setLoading(false)
  }, [])

  const saveAuth = useCallback((tokenVal, userVal) => {
    localStorage.setItem('auth_token', tokenVal)
    localStorage.setItem('auth_user', JSON.stringify(userVal))
    setToken(tokenVal)
    setUser(userVal)
  }, [])

  const clearAuth = useCallback(() => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    setToken(null)
    setUser(null)
  }, [])

  const register = useCallback(async (email, password, fullName) => {
    const res = await authAPI.register({ email, password, full_name: fullName })
    saveAuth(res.data.access_token, res.data.user)
    return res.data
  }, [saveAuth])

  const login = useCallback(async (email, password) => {
    const res = await authAPI.login({ email, password })
    saveAuth(res.data.access_token, res.data.user)
    return res.data
  }, [saveAuth])

  const logout = useCallback(() => {
    clearAuth()
  }, [clearAuth])

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser)
    localStorage.setItem('auth_user', JSON.stringify(updatedUser))
  }, [])

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!token,
    register,
    login,
    logout,
    updateUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
