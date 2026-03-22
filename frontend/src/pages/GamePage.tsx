import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Gamepad2, Plus, X, Server, Cpu, Globe, Users,
  RefreshCw, PlayCircle, StopCircle, Loader2, ChevronRight,
  ArrowLeft, ExternalLink, Terminal, CheckCircle, XCircle
} from 'lucide-react'
import client from '../api/client'
import { useAuthStore } from '../store/authStore'

interface MCServer {
  id: number
  name: string
  version: string
  type: string
  port: number
  memory_mb: number
  motd: string
  max_players: number
  status: string
  created_at: string
}

function statusBadge(status: string) {
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Running
      </span>
    )
  }
  if (status === 'starting' || status === 'stopping') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
        <Loader2 size={10} className="animate-spin" />
        {status === 'starting' ? 'Starting' : 'Stopping'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      Stopped
    </span>
  )
}

interface CreateModalProps {
  onClose: () => void
  onCreated: () => void
}

function CreateModal({ onClose, onCreated }: CreateModalProps) {
  const [form, setForm] = useState({
    name: '',
    type: 'paper',
    version: '1.21.4',
    java_version: '21',
    port: 25565,
    memory_mb: 1024,
    motd: 'A Minecraft Server',
    max_players: 20,
    jar_url: '',
  })
  const [jarFile, setJarFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await client.post('/mc/servers', {
        name: form.name,
        type: form.type,
        version: form.version,
        java_version: form.java_version,
        port: Number(form.port),
        memory_mb: Number(form.memory_mb),
        motd: form.motd,
        max_players: Number(form.max_players),
      })
      const newServer = res.data.data as MCServer

      if (jarFile) {
        const fd = new FormData()
        fd.append('jar', jarFile)
        await client.post(`/mc/servers/${newServer.id}/jar/upload`, fd)
      } else if (form.jar_url.trim()) {
        await client.post(`/mc/servers/${newServer.id}/jar/download`, { url: form.jar_url.trim() })
      }

      onCreated()
      onClose()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } }; message?: string }
      setError(e.response?.data?.error || e.message || 'Failed to create server')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-lg">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Gamepad2 size={18} className="text-cyber-400" />
            <h2 className="text-lg font-bold text-slate-100">Yeni Sunucu</h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-surface-700/60 rounded-lg transition-colors">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Sunucu Adı *</label>
              <input
                className="input w-full"
                required
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="my-server"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Tür</label>
              <select
                className="input w-full"
                value={form.type}
                onChange={e => setForm({ ...form, type: e.target.value })}
              >
                <option value="paper">Paper</option>
                <option value="vanilla">Vanilla</option>
                <option value="fabric">Fabric</option>
                <option value="forge">Forge</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Versiyon</label>
              <input
                className="input w-full"
                value={form.version}
                onChange={e => setForm({ ...form, version: e.target.value })}
                placeholder="1.21.4"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Java Sürümü</label>
              <select
                className="input w-full"
                value={form.java_version}
                onChange={e => setForm({ ...form, java_version: e.target.value })}
              >
                <option value="21">Java 21 (1.20.5+)</option>
                <option value="17">Java 17 (1.18–1.20.4)</option>
                <option value="11">Java 11 (1.17)</option>
                <option value="8">Java 8 (1.7–1.16)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Port</label>
              <input
                type="number"
                className="input w-full"
                value={form.port}
                onChange={e => setForm({ ...form, port: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Bellek (MB)</label>
              <input
                type="number"
                className="input w-full"
                value={form.memory_mb}
                onChange={e => setForm({ ...form, memory_mb: Number(e.target.value) })}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1.5">MOTD</label>
              <input
                className="input w-full"
                value={form.motd}
                onChange={e => setForm({ ...form, motd: e.target.value })}
                placeholder="A Minecraft Server"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Max Oyuncu</label>
              <input
                type="number"
                className="input w-full"
                value={form.max_players}
                onChange={e => setForm({ ...form, max_players: Number(e.target.value) })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">JAR URL (opsiyonel)</label>
            <input
              className="input w-full"
              value={form.jar_url}
              onChange={e => setForm({ ...form, jar_url: e.target.value })}
              placeholder="https://papermc.io/api/v2/projects/paper/.../download"
              disabled={!!jarFile}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">veya JAR Yükle</label>
            <input
              type="file"
              accept=".jar"
              className="block w-full text-sm text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-cyber-500/20 file:text-cyber-400 hover:file:bg-cyber-500/30 cursor-pointer"
              onChange={e => setJarFile(e.target.files?.[0] ?? null)}
              disabled={!!form.jar_url.trim()}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn flex-1 bg-surface-700 hover:bg-surface-600 text-slate-300">
              İptal
            </button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              {loading ? 'Oluşturuluyor...' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function GameSelector({ onSelect }: { onSelect: (panel: 'hpanel' | 'pterodactyl') => void }) {
  return (
    <div className="p-6 flex flex-col items-center justify-center min-h-[70vh]">
      <div className="mb-10 text-center">
        <div className="relative w-14 h-14 mx-auto mb-4 flex items-center justify-center">
          <div className="absolute inset-0 rounded-2xl bg-cyber-500/20 blur-md" />
          <div className="relative w-14 h-14 rounded-2xl bg-surface-800 border border-cyber-600/50 flex items-center justify-center">
            <Gamepad2 size={22} className="text-cyber-400" />
          </div>
        </div>
        <h1 className="text-2xl font-bold text-white">Game Servers</h1>
        <p className="text-sm text-slate-500 mt-1">Hangi panel ile devam etmek istersiniz?</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-2xl">
        {/* hPanel Game */}
        <button
          onClick={() => onSelect('hpanel')}
          className="card group cursor-pointer hover:border-cyber-500/50 hover:shadow-xl hover:shadow-cyber-500/10 transition-all duration-200 text-left p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-cyber-500/15 border border-cyber-500/30 flex items-center justify-center flex-shrink-0 group-hover:bg-cyber-500/25 transition-colors">
              <Gamepad2 size={18} className="text-cyber-400" />
            </div>
            <div>
              <div className="font-black italic text-lg" style={{ background: 'linear-gradient(90deg, #06b6d4, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                hPanel Game
              </div>
              <div className="text-[10px] font-mono text-slate-600">// dahili panel</div>
            </div>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Minecraft sunucu yönetimi, konsol, eklenti kurulumu, yedekleme ve dünya yükleme.
            Doğrudan hPanel üzerinden yönetin.
          </p>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-cyber-400 font-medium">
            <span>Aç</span>
            <ChevronRight size={13} />
          </div>
        </button>

        {/* Pterodactyl */}
        <button
          onClick={() => onSelect('pterodactyl')}
          className="card group cursor-pointer hover:border-violet-500/50 hover:shadow-xl hover:shadow-violet-500/10 transition-all duration-200 text-left p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center flex-shrink-0 group-hover:bg-violet-500/25 transition-colors">
              <Server size={18} className="text-violet-400" />
            </div>
            <div>
              <div className="font-black text-lg text-white">Pterodactyl</div>
              <div className="text-[10px] font-mono text-slate-600">// açık kaynak panel</div>
            </div>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Güçlü, çok kullanıcılı oyun sunucu yönetim paneli. Minecraft, CS2, Rust ve daha fazlası için.
          </p>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-violet-400 font-medium">
            <span>Siteye Git</span>
            <ChevronRight size={13} />
          </div>
        </button>
      </div>
    </div>
  )
}

// ---- Pterodactyl Install Page ----
function PterodactylPage({ onBack }: { onBack: () => void }) {
  const accessToken = useAuthStore(s => s.accessToken)
  const [status, setStatus] = useState<'idle' | 'installing' | 'done' | 'failed'>('idle')
  const [panelURL, setPanelURL] = useState('')
  const [form, setForm] = useState({
    fqdn: '', email: '', user_email: '', user_username: 'admin',
    user_firstname: 'Admin', user_lastname: 'User',
    user_password: '', assume_ssl: false,
  })
  const [err, setErr] = useState('')
  const linesRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const [lines, setLines] = useState<string[]>([])

  useEffect(() => {
    // Check if already installed
    client.get('/pterodactyl/status').then(r => {
      const d = r.data.data
      if (d.status === 'done' && d.panel_url) { setStatus('done'); setPanelURL(d.panel_url) }
      else if (d.status === 'installing') startWS()
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (linesRef.current) linesRef.current.scrollTop = linesRef.current.scrollHeight
  }, [lines])

  function startWS() {
    if (wsRef.current) return
    setStatus('installing')
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${window.location.host}/api/pterodactyl/console?token=${accessToken}`)
    wsRef.current = ws
    ws.onmessage = e => setLines(prev => [...prev.slice(-1000), e.data.replace(/\n$/, '')])
    ws.onclose = () => {
      wsRef.current = null
      client.get('/pterodactyl/status').then(r => {
        const d = r.data.data
        setStatus(d.status as any)
        if (d.panel_url) setPanelURL(d.panel_url)
      })
    }
  }

  async function handleInstall(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    try {
      await client.post('/pterodactyl/install', {
        fqdn: form.fqdn, email: form.email,
        user_email: form.user_email, user_username: form.user_username,
        user_firstname: form.user_firstname, user_lastname: form.user_lastname,
        user_password: form.user_password, assume_ssl: form.assume_ssl,
      })
      setLines([])
      startWS()
    } catch (e: any) {
      setErr(e?.response?.data?.error || 'Kurulum başlatılamadı')
    }
  }

  function lineColor(line: string) {
    if (line.includes('[HATA]') || line.includes('[ERR]') || line.toLowerCase().includes('error')) return 'text-red-400'
    if (line.includes('✓') || line.toLowerCase().includes('success') || line.toLowerCase().includes('done')) return 'text-emerald-400'
    if (line.startsWith('*') || line.startsWith('[')) return 'text-cyber-400'
    return 'text-slate-300'
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-surface-700 transition-colors">
          <ArrowLeft size={16} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white">Pterodactyl Kurulumu</h1>
          <p className="text-xs text-slate-500 font-mono">// açık kaynak oyun sunucu paneli</p>
        </div>
      </div>

      {/* Done state */}
      {status === 'done' && (
        <div className="card border-emerald-500/30 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle size={22} className="text-emerald-400" />
            <div>
              <p className="font-semibold text-white">Pterodactyl başarıyla kuruldu!</p>
              <p className="text-xs text-slate-500 font-mono mt-0.5">{panelURL}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <a href={panelURL} target="_blank" rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-2">
              <ExternalLink size={14} />
              Pterodactyl Paneline Git
            </a>
            <button onClick={async () => { await client.post('/pterodactyl/reset'); setStatus('idle'); setLines([]) }}
              className="btn bg-surface-700 hover:bg-surface-600 text-slate-400 hover:text-slate-200 text-xs">
              Sıfırla
            </button>
          </div>
        </div>
      )}

      {/* Failed state */}
      {status === 'failed' && (
        <div className="card border-red-500/30 flex items-center gap-3">
          <XCircle size={20} className="text-red-400 flex-shrink-0" />
          <p className="text-sm text-red-400">Kurulum başarısız. Aşağıdaki logları inceleyin ve tekrar deneyin.</p>
        </div>
      )}

      {/* Install form */}
      {(status === 'idle' || status === 'failed') && (
        <form onSubmit={handleInstall} className="card space-y-4">
          <h3 className="text-sm font-semibold text-slate-200">Kurulum Bilgileri</h3>
          {err && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">{err}</div>}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Panel Domain (FQDN) *</label>
              <input className="input w-full font-mono" placeholder="panel.example.com" required
                value={form.fqdn} onChange={e => setForm({...form, fqdn: e.target.value})} />
              <p className="text-[10px] text-slate-600 mt-1">DNS kaydı bu sunucuya işaret etmeli</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Sistem E-postası *</label>
              <input className="input w-full" type="email" placeholder="admin@example.com" required
                value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Admin E-postası *</label>
              <input className="input w-full" type="email" placeholder="admin@example.com" required
                value={form.user_email} onChange={e => setForm({...form, user_email: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Admin Kullanıcı Adı *</label>
              <input className="input w-full font-mono" placeholder="admin" required
                value={form.user_username} onChange={e => setForm({...form, user_username: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Admin Şifresi *</label>
              <input className="input w-full" type="password" placeholder="••••••••" required
                value={form.user_password} onChange={e => setForm({...form, user_password: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Ad</label>
              <input className="input w-full" value={form.user_firstname}
                onChange={e => setForm({...form, user_firstname: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Soyad</label>
              <input className="input w-full" value={form.user_lastname}
                onChange={e => setForm({...form, user_lastname: e.target.value})} />
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input type="checkbox" id="assume_ssl" checked={form.assume_ssl}
                onChange={e => setForm({...form, assume_ssl: e.target.checked})}
                className="w-4 h-4 rounded border-surface-600 bg-surface-800 text-cyber-500 focus:ring-cyber-500/30" />
              <label htmlFor="assume_ssl" className="text-xs text-slate-400">HTTPS kullan (SSL önceden yapılandırılmış olmalı)</label>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 space-y-1">
            <p>⚠️ Kurulum yaklaşık 5-15 dakika sürer</p>
            <p>⚠️ Bu sunucuda 80/443 portu kullanılabilir olmalı</p>
            <p>⚠️ Domain DNS kaydı bu sunucuya işaret etmeli</p>
          </div>

          <button type="submit" className="btn-primary flex items-center gap-2">
            <Server size={14} />
            Pterodactyl'ı Kur
          </button>
        </form>
      )}

      {/* Console output */}
      {(status === 'installing' || lines.length > 0) && (
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Terminal size={13} className="text-cyber-400" />
            <h3 className="text-xs font-mono text-slate-400 uppercase tracking-widest">Kurulum Çıktısı</h3>
            {status === 'installing' && <Loader2 size={11} className="animate-spin text-cyber-400 ml-auto" />}
          </div>
          <div ref={linesRef} className="h-80 overflow-y-auto bg-surface-950 rounded-lg p-3 font-mono text-xs space-y-0.5">
            {lines.map((l, i) => (
              <div key={i} className={lineColor(l)}>{l || '\u00A0'}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function GamePage() {
  const [panel, setPanel] = useState<'select' | 'hpanel' | 'pterodactyl'>('select')
  const [servers, setServers] = useState<MCServer[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const navigate = useNavigate()

  const fetchServers = async () => {
    try {
      const res = await client.get('/mc/servers')
      setServers(res.data.data || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (panel !== 'hpanel') return
    fetchServers()
    const interval = setInterval(fetchServers, 5000)
    return () => clearInterval(interval)
  }, [panel])

  function handleSelect(p: 'hpanel' | 'pterodactyl') {
    setPanel(p)
  }

  if (panel === 'select') {
    return <GameSelector onSelect={handleSelect} />
  }

  if (panel === 'pterodactyl') {
    return <PterodactylPage onBack={() => setPanel('select')} />
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative w-9 h-9 flex items-center justify-center">
            <div className="absolute inset-0 rounded-xl bg-cyber-500/20 blur-sm" />
            <div className="relative w-9 h-9 rounded-xl bg-surface-800 border border-cyber-600/50 flex items-center justify-center">
              <Gamepad2 size={16} className="text-cyber-400" />
            </div>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Game Servers</h1>
            <p className="text-xs text-slate-500">Minecraft sunucu yönetimi</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchServers} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
            <RefreshCw size={14} />
          </button>
          <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2">
            <Plus size={14} />
            Yeni Sunucu
          </button>
        </div>
      </div>

      {/* Server grid */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 size={24} className="animate-spin text-cyber-400" />
        </div>
      ) : servers.length === 0 ? (
        <div className="card flex flex-col items-center justify-center h-48 text-center">
          <Server size={32} className="text-slate-600 mb-3" />
          <p className="text-slate-400 font-medium">Henüz sunucu yok</p>
          <p className="text-slate-600 text-sm mt-1">İlk Minecraft sunucunuzu oluşturun</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary mt-4 flex items-center gap-2">
            <Plus size={14} />
            Sunucu Oluştur
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {servers.map(server => (
            <div
              key={server.id}
              onClick={() => navigate(`/game/${server.id}`)}
              className="card cursor-pointer hover:border-cyber-600/50 hover:shadow-lg hover:shadow-cyber-500/5 transition-all duration-200 group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-surface-700 border border-surface-600/50 flex items-center justify-center flex-shrink-0">
                    <Gamepad2 size={14} className="text-cyber-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-200 group-hover:text-cyber-300 transition-colors leading-tight">{server.name}</p>
                    <p className="text-xs text-slate-500 font-mono">{server.type} {server.version}</p>
                  </div>
                </div>
                {statusBadge(server.status)}
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Globe size={11} className="text-slate-600" />
                  <span className="font-mono">:{server.port}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Cpu size={11} className="text-slate-600" />
                  <span>{server.memory_mb}MB</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Users size={11} className="text-slate-600" />
                  <span>max {server.max_players}</span>
                </div>
              </div>

              {server.motd && (
                <p className="mt-2.5 text-xs text-slate-600 italic truncate border-t border-surface-700/50 pt-2">{server.motd}</p>
              )}

              <div className="flex items-center gap-2 mt-3 pt-2 border-t border-surface-700/50">
                {server.status === 'running' ? (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <PlayCircle size={12} />
                    <span>Çalışıyor</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <StopCircle size={12} />
                    <span>Durduruldu</span>
                  </div>
                )}
                <span className="ml-auto text-xs text-slate-600">→ Yönet</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateModal onClose={() => setShowCreate(false)} onCreated={fetchServers} />
      )}
    </div>
  )
}
