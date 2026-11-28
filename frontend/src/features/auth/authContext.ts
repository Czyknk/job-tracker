import {
  createContext,
} from 'react'

import type { AuthUser, ChangePasswordRequest, LoginRequest } from './authTypes'

export interface AuthContextValue {
  accessToken: string | null
  user: AuthUser | null
  /** The user may change data (ADMIN). Mirrors the backend rule: every non-GET request under /api needs ADMIN. */
  canWrite: boolean
  /** The read-only demo account; drives the demo banner, not permissions (use canWrite for those). */
  isDemo: boolean
  isLoading: boolean
  passwordChanged: boolean
  login: (request: LoginRequest) => Promise<void>
  logout: () => Promise<void>
  changePassword: (request: ChangePasswordRequest) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
