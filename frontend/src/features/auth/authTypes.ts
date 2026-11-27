import type { Schemas } from '../../shared/api/schemas'

export type LoginRequest = Schemas['LoginRequest']
export type TokenResponse = Schemas['TokenResponse']
export type CurrentUserResponse = Schemas['CurrentUserResponse']
export type ChangePasswordRequest = Schemas['ChangePasswordRequest']
export type UserRole = CurrentUserResponse['role']

// The signed-in user as the frontend keeps it in the auth context
export interface AuthUser {
  id: number
  role: UserRole
  email: string | null
}
