import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  token: string | null
  username: string | null
  fullName: string | null
  role: string | null
  setAuth: (token: string, username: string, fullName: string, role: string) => void
  logout: () => void
  isAdmin: () => boolean
  isLoggedIn: () => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      username: null,
      fullName: null,
      role: null,
      setAuth: (token, username, fullName, role) =>
        set({ token, username, fullName, role }),
      logout: () => set({ token: null, username: null, fullName: null, role: null }),
      isAdmin: () => get().role === 'Admin',
      isLoggedIn: () => !!get().token,
    }),
    { name: 'em-auth' }
  )
)
