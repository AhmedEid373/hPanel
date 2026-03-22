import { useAuthStore } from '../store/authStore'
import { login as apiLogin, logout as apiLogout } from '../api/auth'

export function useAuth() {
  const { user, isAuthenticated, setAuth, logout: storeLogout } = useAuthStore()

  async function login(email: string, password: string, remember = false) {
    const res = await apiLogin(email, password, remember)
    setAuth(res.user, res.access_token)
  }

  async function logout() {
    await apiLogout()
    storeLogout()
  }

  return { user, isAuthenticated, login, logout }
}
