import { createContext, useContext, useEffect, useState } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('cleantrack_user')
    return saved ? JSON.parse(saved) : null
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('cleantrack_token')
    if (!token) return
    api.get('/auth/me').then(({ data }) => {
      setUser(data)
      localStorage.setItem('cleantrack_user', JSON.stringify(data))
    }).catch(() => {
      localStorage.removeItem('cleantrack_token')
      localStorage.removeItem('cleantrack_user')
      setUser(null)
    })
  }, [])

  const login = async (email, password) => {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', { email, password })
      localStorage.setItem('cleantrack_token', data.token)
      localStorage.setItem('cleantrack_user', JSON.stringify(data.user))
      setUser(data.user)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const register = async (payload) => {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/register', payload)
      localStorage.setItem('cleantrack_token', data.token)
      localStorage.setItem('cleantrack_user', JSON.stringify(data.user))
      setUser(data.user)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('cleantrack_token')
    localStorage.removeItem('cleantrack_user')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, register, logout, loading }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
