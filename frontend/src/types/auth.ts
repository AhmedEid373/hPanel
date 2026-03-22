export interface User {
  id: number
  email: string
  username: string
  role: 'admin' | 'subuser'
  is_active: boolean
  last_login_at: string | null
  created_at: string
}

export interface UserInfo {
  id: number
  email: string
  username: string
  role: 'admin' | 'subuser'
}

export interface TokenResponse {
  access_token: string
  user: UserInfo
}
