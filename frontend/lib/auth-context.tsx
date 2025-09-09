"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { apiClient } from "./api-client"
import { wsClient } from "./websocket-client"

interface User {
  id: number
  nickname: string
  age: string
  status: string
  created_at: string
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  login: (nickname: string, age: string) => Promise<boolean>
  logout: () => void
  loading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const isAuthenticated = !!user

  useEffect(() => {
    // Check if user is already logged in
    const checkAuth = async () => {
      const token = localStorage.getItem("auth_token")
      if (token) {
        apiClient.setToken(token)
        const response = await apiClient.getCurrentUser()
        if (response.data) {
          setUser(response.data)
          wsClient.setToken(token)
          wsClient.connect()
        } else {
          // Invalid token, clear it
          apiClient.clearToken()
        }
      }
      setLoading(false)
    }

    checkAuth()
  }, [])

  const login = async (nickname: string, age: string): Promise<boolean> => {
    setLoading(true)
    try {
      const response = await apiClient.login(nickname, age)
      if (response.data) {
        const { access_token, user: userData } = response.data
        apiClient.setToken(access_token)
        setUser(userData)
        wsClient.setToken(access_token)
        wsClient.connect()
        setLoading(false)
        return true
      }
      setLoading(false)
      return false
    } catch (error) {
      setLoading(false)
      return false
    }
  }

  const logout = () => {
    apiClient.clearToken()
    wsClient.disconnect()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout, loading }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
