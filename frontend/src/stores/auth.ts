import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

const TOKEN_KEY = 'oms_token'
const USER_KEY = 'oms_user'

export interface AuthUser {
  id: number
  username: string
  displayName: string
  email?: string | null
  roles: string[]
  permissions: string[]
  status: string
}

interface AuthState {
  token: string | null
  user: AuthUser | null
  setSession: (token: string, user: AuthUser) => void
  clear: () => void
  restore: () => void
}

export const useAuthStore = create<AuthState>()(
  devtools(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => {
        localStorage.setItem(TOKEN_KEY, token)
        localStorage.setItem(USER_KEY, JSON.stringify(user))
        set({ token, user })
      },
      clear: () => {
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
        set({ token: null, user: null })
      },
      restore: () => {
        const token = localStorage.getItem(TOKEN_KEY)
        const userRaw = localStorage.getItem(USER_KEY)
        if (token && userRaw) {
          try {
            const user = JSON.parse(userRaw) as AuthUser
            set({ token, user })
          } catch {
            localStorage.removeItem(TOKEN_KEY)
            localStorage.removeItem(USER_KEY)
          }
        }
      },
    }),
    { name: 'auth-store' }
  )
)
