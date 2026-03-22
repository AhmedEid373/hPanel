import client from './client'
import type { ApiResponse } from '../types/api'
import type { User } from '../types/auth'

export interface CreateUserPayload {
  email: string
  username: string
  password: string
  role: 'admin' | 'subuser'
}

export interface UpdateUserPayload {
  email?: string
  username?: string
  role?: string
  is_active?: boolean
}

export async function getUsers(): Promise<User[]> {
  const res = await client.get<ApiResponse<User[]>>('/users')
  return res.data.data || []
}

export async function createUser(payload: CreateUserPayload): Promise<User> {
  const res = await client.post<ApiResponse<User>>('/users', payload)
  if (!res.data.success || !res.data.data) throw new Error(res.data.error || 'Failed')
  return res.data.data
}

export async function updateUser(id: number, payload: UpdateUserPayload): Promise<User> {
  const res = await client.put<ApiResponse<User>>(`/users/${id}`, payload)
  if (!res.data.success || !res.data.data) throw new Error(res.data.error || 'Failed')
  return res.data.data
}

export async function deleteUser(id: number): Promise<void> {
  await client.delete(`/users/${id}`)
}

export async function getProfile(): Promise<User> {
  const res = await client.get<ApiResponse<User>>('/me')
  if (!res.data.success || !res.data.data) throw new Error('Failed')
  return res.data.data
}

export async function updateProfile(payload: UpdateUserPayload): Promise<User> {
  const res = await client.put<ApiResponse<User>>('/me', payload)
  if (!res.data.success || !res.data.data) throw new Error(res.data.error || 'Failed')
  return res.data.data
}

export async function changePassword(current_password: string, new_password: string): Promise<void> {
  await client.put('/me/password', { current_password, new_password })
}
