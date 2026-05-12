import { request } from './request'
import type { AuthUser } from '@/stores'

export interface LoginParams {
  username: string
  password: string
}

interface BackendUser {
  id: number
  username: string
  display_name: string
  email: string | null
  roles: string[]
  permissions: string[]
  status: string
}

export interface LoginResult {
  token: string
  user: AuthUser
}

interface RawLoginResponse {
  token: string
  user: BackendUser
}

function adaptUser(u: BackendUser): AuthUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    email: u.email,
    roles: u.roles,
    permissions: u.permissions,
    status: u.status,
  }
}

export async function login(params: LoginParams): Promise<LoginResult> {
  const raw = await request.post<RawLoginResponse>('/auth/login', params)
  return { token: raw.token, user: adaptUser(raw.user) }
}

export async function logout(): Promise<void> {
  await request.post<{ message: string }>('/auth/logout')
}

export async function me(): Promise<AuthUser> {
  const raw = await request.get<BackendUser>('/auth/me')
  return adaptUser(raw)
}
