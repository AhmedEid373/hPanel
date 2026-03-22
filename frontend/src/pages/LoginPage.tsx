import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Mail, Lock, AlertCircle } from 'lucide-react'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password, remember)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Giriş başarısız')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-surface-900">

      <div className="relative w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl border border-surface-500 bg-surface-800 flex items-center justify-center mb-5">
            <span className="text-3xl font-black italic text-slate-100">h</span>
          </div>
          <h1 className="text-4xl font-black italic tracking-tight leading-none text-slate-100">
            hPanel
          </h1>
          <p className="text-slate-600 text-xs mt-2 font-mono tracking-widest">SERVER PANEL</p>
        </div>

        {/* Form card */}
        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1.5 uppercase tracking-wider">E-posta</label>
              <div className="relative">
                <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  className="input pl-9" placeholder="admin@panel.local" required autoFocus />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1.5 uppercase tracking-wider">Şifre</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="input pl-9" placeholder="••••••••" required />
              </div>
            </div>

            {/* Remember me */}
            <label className="flex items-center gap-2.5 cursor-pointer group">
              <div className="relative flex-shrink-0">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="sr-only"
                />
                <div className={`w-4 h-4 rounded border transition-all ${
                  remember
                    ? 'bg-slate-200 border-slate-200'
                    : 'bg-surface-700 border-surface-500 group-hover:border-surface-400'
                }`}>
                  {remember && (
                    <svg viewBox="0 0 12 12" className="w-full h-full p-0.5" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="#111" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              </div>
              <span className="text-xs text-slate-400 font-mono group-hover:text-slate-300 transition-colors">
                Beni hatırla
              </span>
              <span className="text-[10px] text-slate-600 ml-auto font-mono">
                {remember ? `${Math.round(30 * 24)}s` : 'oturum'}
              </span>
            </label>

            {error && (
              <div className="flex items-center gap-2 bg-red-500/8 border border-red-500/25 rounded-lg px-3 py-2.5">
                <AlertCircle size={13} className="text-red-400 flex-shrink-0" />
                <p className="text-red-400 text-xs font-mono">{error}</p>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-1 py-2.5">
              {loading ? '// bağlanıyor...' : 'GİRİŞ YAP'}
            </button>
          </form>
        </div>

        <p className="text-center text-[10px] text-slate-700 font-mono mt-4">
          Beni hatırla seçiliyse {30} gün oturum açık kalır
        </p>
      </div>
    </div>
  )
}
