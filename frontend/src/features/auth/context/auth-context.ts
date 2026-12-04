import { createContext } from "react"

import type { AuthUser, LoginResponse } from "@/features/auth/types"

export interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  setSession: (data: LoginResponse) => void
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
