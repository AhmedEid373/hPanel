import { useState, type FormEvent } from 'react'
import { useAuthStore } from '../store/authStore'
import { changePassword } from '../api/users'
import { Lock, CheckCircle } from 'lucide-react'

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handlePassword(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess(false)
    setLoading(true)
    try {
      await changePassword(current, next)
      setSuccess(true)
      setCurrent('')
      setNext('')
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Hata oluştu')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold text-white mb-6">Profil</h1>

      <div className="card mb-4">
        <h2 className="text-sm font-medium text-slate-300 mb-4">Hesap Bilgileri</h2>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Kullanıcı Adı', value: user?.username },
            { label: 'E-posta', value: user?.email },
            { label: 'Rol', value: user?.role === 'admin' ? 'Admin' : 'Kullanıcı' },
          ].map((item) => (
            <div key={item.label}>
              <p className="text-xs text-slate-500 mb-1">{item.label}</p>
              <p className="text-sm text-slate-200 font-medium">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <Lock size={16} className="text-slate-400" />
          <h2 className="text-sm font-medium text-slate-300">Şifre Değiştir</h2>
        </div>
        <form onSubmit={handlePassword} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Mevcut Şifre</label>
            <input className="input" type="password" value={current} onChange={e => setCurrent(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Yeni Şifre</label>
            <input className="input" type="password" value={next} onChange={e => setNext(e.target.value)} required minLength={6} />
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          {success && (
            <div className="flex items-center gap-2 text-green-400 text-sm">
              <CheckCircle size={14} />
              Şifre başarıyla değiştirildi
            </div>
          )}
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Kaydediliyor...' : 'Şifreyi Güncelle'}
          </button>
        </form>
      </div>
    </div>
  )
}
