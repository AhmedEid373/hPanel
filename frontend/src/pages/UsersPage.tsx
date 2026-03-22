import { useEffect, useState } from 'react'
import type { User } from '../types/auth'
import { getUsers, createUser, updateUser, deleteUser } from '../api/users'
import { UserPlus, Trash2, Edit2, Shield, User as UserIcon } from 'lucide-react'

type FormMode = 'create' | 'edit' | null

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [formMode, setFormMode] = useState<FormMode>(null)
  const [editTarget, setEditTarget] = useState<User | null>(null)
  const [form, setForm] = useState<{ email: string; username: string; password: string; role: 'admin' | 'subuser' }>({ email: '', username: '', password: '', role: 'subuser' })
  const [error, setError] = useState('')

  async function load() {
    try {
      const data = await getUsers()
      setUsers(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setForm({ email: '', username: '', password: '', role: 'subuser' })
    setEditTarget(null)
    setFormMode('create')
    setError('')
  }

  function openEdit(user: User) {
    setForm({ email: user.email, username: user.username, password: '', role: user.role })
    setEditTarget(user)
    setFormMode('edit')
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      if (formMode === 'create') {
        await createUser(form)
      } else if (editTarget) {
        await updateUser(editTarget.id, { email: form.email, username: form.username, role: form.role })
      }
      setFormMode(null)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Hata oluştu')
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Bu kullanıcıyı silmek istediğinizden emin misiniz?')) return
    await deleteUser(id)
    load()
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Kullanıcılar</h1>
          <p className="text-slate-400 text-sm">{users.length} kullanıcı</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <UserPlus size={16} />
          Yeni Kullanıcı
        </button>
      </div>

      {/* Modal */}
      {formMode && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="card w-full max-w-md">
            <h2 className="text-lg font-semibold text-white mb-4">
              {formMode === 'create' ? 'Yeni Kullanıcı' : 'Kullanıcı Düzenle'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">E-posta</label>
                <input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Kullanıcı Adı</label>
                <input className="input" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} required />
              </div>
              {formMode === 'create' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Şifre</label>
                  <input className="input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
                </div>
              )}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Rol</label>
                <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value as any }))}>
                  <option value="subuser">Kullanıcı</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {error && <p className="text-red-400 text-sm">{error}</p>}
              <div className="flex gap-3 mt-4">
                <button type="button" onClick={() => setFormMode(null)} className="btn-ghost flex-1">İptal</button>
                <button type="submit" className="btn-primary flex-1">Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Desktop table */}
      <div className="card p-0 overflow-hidden hidden sm:block">
        {loading ? (
          <div className="p-8 text-center text-slate-500 text-sm">Yükleniyor...</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-surface-700">
                <th className="text-left text-xs font-mono text-slate-500 px-5 py-3 uppercase tracking-wider">Kullanıcı</th>
                <th className="text-left text-xs font-mono text-slate-500 px-4 py-3 uppercase tracking-wider">Rol</th>
                <th className="text-left text-xs font-mono text-slate-500 px-4 py-3 uppercase tracking-wider">Durum</th>
                <th className="text-left text-xs font-mono text-slate-500 px-4 py-3 uppercase tracking-wider hidden md:table-cell">Kayıt</th>
                <th className="px-4 py-3 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-700/50">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-surface-700/20 transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full border border-cyber-600/30 bg-surface-700 flex items-center justify-center text-cyber-400 text-xs font-bold flex-shrink-0">
                        {user.username[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm text-slate-200 font-medium truncate">{user.username}</p>
                        <p className="text-xs text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${user.role === 'admin' ? 'bg-cyber-500/10 text-cyber-400 border border-cyber-600/20' : 'bg-surface-700 text-slate-500'}`}>
                      {user.role === 'admin' ? <Shield size={9} /> : <UserIcon size={9} />}
                      {user.role === 'admin' ? 'Admin' : 'User'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${user.is_active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                      {user.is_active ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 font-mono hidden md:table-cell">
                    {new Date(user.created_at).toLocaleDateString('tr-TR')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button onClick={() => openEdit(user)} className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={() => handleDelete(user.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Mobile card list */}
      <div className="sm:hidden space-y-2">
        {loading ? (
          <div className="card text-center text-slate-500 text-sm py-8">Yükleniyor...</div>
        ) : users.map((user) => (
          <div key={user.id} className="card flex items-center gap-3 p-3">
            <div className="w-9 h-9 rounded-full border border-cyber-600/30 bg-surface-700 flex items-center justify-center text-cyber-400 text-sm font-bold flex-shrink-0">
              {user.username[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-200 font-medium truncate">{user.username}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
              <div className="flex gap-1.5 mt-1">
                <span className={`badge text-[10px] ${user.role === 'admin' ? 'bg-cyber-500/10 text-cyber-400' : 'bg-surface-700 text-slate-500'}`}>
                  {user.role === 'admin' ? 'Admin' : 'User'}
                </span>
                <span className={`badge text-[10px] ${user.is_active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                  {user.is_active ? 'Aktif' : 'Pasif'}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <button onClick={() => openEdit(user)} className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
                <Edit2 size={14} />
              </button>
              <button onClick={() => handleDelete(user.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
