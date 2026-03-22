import client from './client'
import type { ApiResponse } from '../types/api'
import type { TokenResponse } from '../types/auth'

export async function login(email: string, password: string, remember = false): Promise<TokenResponse> {
  const res = await client.post<ApiResponse<TokenResponse>>('/auth/login', { email, password, remember })
  if (!res.data.success || !res.data.data) throw new Error(res.data.error || 'Login failed')
  return res.data.data
}

export async function logout(): Promise<void> {
  await client.post('/auth/logout').catch(() => {})
}
