import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const client = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

// Attach access token to every request
client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let refreshing = false
let refreshQueue: Array<(token: string) => void> = []

// Auto-refresh on 401
client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config

    if (error.response?.status !== 401 || original._retry) {
      return Promise.reject(error)
    }

    if (refreshing) {
      return new Promise((resolve) => {
        refreshQueue.push((token) => {
          original.headers.Authorization = `Bearer ${token}`
          resolve(client(original))
        })
      })
    }

    original._retry = true
    refreshing = true

    try {
      const res = await axios.post('/api/auth/refresh', {}, { withCredentials: true })
      const newToken = res.data.data?.access_token
      const user = res.data.data?.user
      if (!newToken) throw new Error('no token')

      const store = useAuthStore.getState()
      if (user) {
        store.setAuth(user, newToken)
      } else {
        store.setAccessToken(newToken)
      }
      refreshQueue.forEach((cb) => cb(newToken))
      refreshQueue = []
      original.headers.Authorization = `Bearer ${newToken}`
      return client(original)
    } catch {
      useAuthStore.getState().logout()
      refreshQueue = []
      return Promise.reject(error)
    } finally {
      refreshing = false
    }
  }
)

export default client
