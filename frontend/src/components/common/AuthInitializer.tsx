import { useEffect } from 'react'
import axios from 'axios'
import { useAuthStore } from '../../store/authStore'
import { Zap } from 'lucide-react'

export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const isInitializing = useAuthStore((s) => s.isInitializing)

  useEffect(() => {
    async function init() {
      try {
        const res = await axios.post(
          '/api/auth/refresh',
          {},
          { withCredentials: true }
        )
        const data = res.data?.data
        if (data?.access_token && data?.user) {
          useAuthStore.getState().setAuth(data.user, data.access_token)
        } else {
          useAuthStore.getState().logout()
        }
      } catch {
        useAuthStore.getState().logout()
      } finally {
        useAuthStore.getState().setInitializing(false)
      }
    }
    init()
  }, [])

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-900">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-xl bg-cyber-500/20 blur-md animate-pulse" />
            <div className="relative w-12 h-12 rounded-xl bg-surface-800 border border-cyber-600/50 flex items-center justify-center">
              <Zap size={20} className="text-cyber-400 animate-pulse" />
            </div>
          </div>
          <p className="text-xs font-mono text-slate-500">// oturum kontrol ediliyor...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
