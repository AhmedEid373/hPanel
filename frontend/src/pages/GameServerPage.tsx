import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import {
  ArrowLeft, Gamepad2, Play, Square, RotateCcw, Zap,
  Users, Plug, Archive, Settings, MonitorPlay, Loader2,
  RefreshCw, Trash2, Download, Upload, Send, Hammer,
  ShieldBan, ChevronRight, Save, AlertTriangle, Globe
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
}

interface Plugin {
  name: string
  size: number
}

interface Backup {
  name: string
  size: number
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

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// ---- Tab: Konsol ----
function ConsoleTab({ server }: { server: MCServer }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const [connected, setConnected] = useState(false)
  const [cmdInput, setCmdInput] = useState('')

  useEffect(() => {
    if (!containerRef.current) return

    const term = new Terminal({
      theme: {
        background: '#080d1a',
        foreground: '#cbd5e1',
        cursor: '#06b6d4',
        cursorAccent: '#080d1a',
        selectionBackground: '#06b6d433',
        black: '#0a0f1e',
        red: '#f87171',
        green: '#34d399',
        yellow: '#fbbf24',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#06b6d4',
        white: '#e2e8f0',
        brightBlack: '#1e293b',
        brightRed: '#fb923c',
        brightGreen: '#4ade80',
        brightYellow: '#facc15',
        brightBlue: '#818cf8',
        brightMagenta: '#e879f9',
        brightCyan: '#22d3ee',
        brightWhite: '#f8fafc',
      },
      fontFamily: '"JetBrains Mono", "Fira Code", monospace',
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: true,
      cursorStyle: 'bar',
      disableStdin: true,
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(containerRef.current)
    fitAddon.fit()

    termRef.current = term
    fitRef.current = fitAddon

    const ro = new ResizeObserver(() => {
      try { fitAddon.fit() } catch { /* ignore */ }
    })
    if (containerRef.current) ro.observe(containerRef.current)

    // Connect WS
    const token = useAuthStore.getState().accessToken
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${proto}//${window.location.host}/api/mc/servers/${server.id}/console?token=${token}`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      term.writeln('\x1b[32m[Connected to console]\x1b[0m')
    }
    ws.onmessage = (ev) => {
      term.writeln(ev.data)
    }
    ws.onclose = () => {
      setConnected(false)
      term.writeln('\r\n\x1b[31m[Disconnected]\x1b[0m')
    }
    ws.onerror = () => {
      setConnected(false)
    }

    return () => {
      ro.disconnect()
      ws.close()
      term.dispose()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server.id])

  const sendCommand = () => {
    if (!cmdInput.trim()) return
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(cmdInput.trim())
    }
    setCmdInput('')
  }

  return (
    <div className="flex flex-col h-full" style={{ minHeight: 0 }}>
      {/* Status bar */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-800/50 border-b border-surface-600/40 flex-shrink-0">
        <MonitorPlay size={12} className="text-cyber-400" />
        <span className="text-xs font-mono text-slate-500 flex-1">{server.name} console</span>
        <span className={`text-xs font-mono ${connected ? 'text-emerald-400' : 'text-red-400'}`}>
          {connected ? '● CONNECTED' : '○ DISCONNECTED'}
        </span>
      </div>

      {/* Terminal */}
      <div
        ref={containerRef}
        className="flex-1 overflow-hidden"
        style={{ padding: '8px 4px 4px 8px', minHeight: 0 }}
        onClick={() => termRef.current?.focus()}
      />

      {/* Command input */}
      <div className="flex items-center gap-2 p-3 bg-surface-800/50 border-t border-surface-600/40 flex-shrink-0">
        <span className="text-xs text-cyber-500 font-mono flex-shrink-0">&gt;</span>
        <input
          className="flex-1 bg-transparent border-none outline-none text-sm font-mono text-slate-200 placeholder-slate-600"
          placeholder="Komut girin..."
          value={cmdInput}
          onChange={e => setCmdInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') sendCommand() }}
          disabled={!connected}
        />
        <button
          onClick={sendCommand}
          disabled={!connected || !cmdInput.trim()}
          className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors disabled:opacity-40"
        >
          <Send size={13} />
        </button>
      </div>
    </div>
  )
}

// ---- Tab: Oyuncular ----
function PlayersTab({ server }: { server: MCServer }) {
  const [players, setPlayers] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  const fetchPlayers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await client.get(`/mc/servers/${server.id}/players`)
      setPlayers(res.data.data || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [server.id])

  useEffect(() => {
    fetchPlayers()
    const t = setInterval(fetchPlayers, 10000)
    return () => clearInterval(t)
  }, [fetchPlayers])

  const sendCmd = async (cmd: string) => {
    try {
      await client.post(`/mc/servers/${server.id}/command`, { command: cmd })
    } catch { /* ignore */ }
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-200">Çevrimiçi Oyuncular</h3>
          <p className="text-xs text-slate-500 mt-0.5">{players.length} oyuncu bağlı</p>
        </div>
        <button onClick={fetchPlayers} disabled={loading} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {players.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Users size={28} className="text-slate-600 mb-2" />
          <p className="text-slate-500 text-sm">Şu anda bağlı oyuncu yok</p>
        </div>
      ) : (
        <div className="space-y-2">
          {players.map(player => (
            <div key={player} className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/50 border border-surface-700/50">
              <div className="w-8 h-8 rounded-lg bg-surface-700 border border-surface-600/50 flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-bold text-cyber-400">{player[0]?.toUpperCase()}</span>
              </div>
              <span className="flex-1 text-sm font-medium text-slate-200">{player}</span>
              <button
                onClick={() => sendCmd(`kick ${player}`)}
                className="px-2.5 py-1.5 text-xs text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors flex items-center gap-1.5 border border-amber-500/20"
              >
                <ChevronRight size={10} />
                Kick
              </button>
              <button
                onClick={() => sendCmd(`ban ${player}`)}
                className="px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/10 rounded-lg transition-colors flex items-center gap-1.5 border border-red-500/20"
              >
                <ShieldBan size={10} />
                Ban
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- Tab: Eklentiler ----
function PluginsTab({ server }: { server: MCServer }) {
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchPlugins = useCallback(async () => {
    setLoading(true)
    try {
      const res = await client.get(`/mc/servers/${server.id}/plugins`)
      setPlugins(res.data.data || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [server.id])

  useEffect(() => { fetchPlugins() }, [fetchPlugins])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('plugin', file)
    try {
      await client.post(`/mc/servers/${server.id}/plugins`, fd)
      fetchPlugins()
    } catch { /* ignore */ }
    e.target.value = ''
  }

  const handleDelete = async (name: string) => {
    if (!confirm(`${name} silinsin mi?`)) return
    try {
      await client.delete(`/mc/servers/${server.id}/plugins/${name}`)
      fetchPlugins()
    } catch { /* ignore */ }
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-200">Eklentiler</h3>
          <p className="text-xs text-slate-500 mt-0.5">{plugins.length} eklenti yüklü · Ekleme sonrası yeniden başlatın</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchPlugins} disabled={loading} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Upload size={13} />
            Yükle
          </button>
          <input ref={fileInputRef} type="file" accept=".jar" className="hidden" onChange={handleUpload} />
        </div>
      </div>

      <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 flex items-center gap-2 text-xs text-amber-400">
        <Plug size={12} />
        Eklentilerin aktif olması için sunucuyu yeniden başlatmanız gerekmektedir.
      </div>

      {plugins.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Plug size={28} className="text-slate-600 mb-2" />
          <p className="text-slate-500 text-sm">Henüz eklenti yüklü değil</p>
        </div>
      ) : (
        <div className="space-y-2">
          {plugins.map(plugin => (
            <div key={plugin.name} className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/50 border border-surface-700/50">
              <div className="w-7 h-7 rounded-lg bg-surface-700 border border-surface-600/50 flex items-center justify-center flex-shrink-0">
                <Plug size={12} className="text-cyber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-200 truncate">{plugin.name}</p>
                <p className="text-xs text-slate-500">{formatBytes(plugin.size)}</p>
              </div>
              <button
                onClick={() => handleDelete(plugin.name)}
                className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- Tab: Yedekler ----
function BackupsTab({ server }: { server: MCServer }) {
  const [backups, setBackups] = useState<Backup[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)

  const fetchBackups = useCallback(async () => {
    setLoading(true)
    try {
      const res = await client.get(`/mc/servers/${server.id}/backups`)
      setBackups(res.data.data || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [server.id])

  useEffect(() => { fetchBackups() }, [fetchBackups])

  const createBackup = async () => {
    setCreating(true)
    try {
      await client.post(`/mc/servers/${server.id}/backups`)
      setTimeout(fetchBackups, 2000)
    } catch { /* ignore */ }
    setCreating(false)
  }

  const deleteBackup = async (name: string) => {
    if (!confirm(`${name} silinsin mi?`)) return
    try {
      await client.delete(`/mc/servers/${server.id}/backups/${name}`)
      fetchBackups()
    } catch { /* ignore */ }
  }

  const downloadBackup = (name: string) => {
    const token = useAuthStore.getState().accessToken
    window.open(`/api/mc/servers/${server.id}/backups/${name}?token=${token}`, '_blank')
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-200">Yedekler</h3>
          <p className="text-xs text-slate-500 mt-0.5">{backups.length} yedek mevcut</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchBackups} disabled={loading} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={createBackup} disabled={creating} className="btn-primary flex items-center gap-2 text-sm">
            {creating ? <Loader2 size={13} className="animate-spin" /> : <Archive size={13} />}
            {creating ? 'Oluşturuluyor...' : 'Yedek Al'}
          </button>
        </div>
      </div>

      {backups.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Archive size={28} className="text-slate-600 mb-2" />
          <p className="text-slate-500 text-sm">Henüz yedek yok</p>
        </div>
      ) : (
        <div className="space-y-2">
          {backups.map(backup => (
            <div key={backup.name} className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/50 border border-surface-700/50">
              <div className="w-7 h-7 rounded-lg bg-surface-700 border border-surface-600/50 flex items-center justify-center flex-shrink-0">
                <Archive size={12} className="text-cyber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-200 truncate">{backup.name}</p>
                <p className="text-xs text-slate-500">{formatBytes(backup.size)} · {new Date(backup.created_at).toLocaleString('tr-TR')}</p>
              </div>
              <button
                onClick={() => downloadBackup(backup.name)}
                className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors"
              >
                <Download size={13} />
              </button>
              <button
                onClick={() => deleteBackup(backup.name)}
                className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- Tab: Ayarlar ----
function SettingsTab({ server, onServerUpdate, onDelete }: { server: MCServer; onServerUpdate: () => void; onDelete: () => void }) {
  const [props, setProps] = useState<Record<string, string>>({})
  const [rawProps, setRawProps] = useState('')
  const [rawMode, setRawMode] = useState(false)
  const [propsLoading, setPropsLoading] = useState(false)
  const [propsSaving, setPropsSaving] = useState(false)
  const [serverForm, setServerForm] = useState({
    memory_mb: server.memory_mb,
    port: server.port,
    motd: server.motd,
    max_players: server.max_players,
  })
  const [serverSaving, setServerSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [jarUrl, setJarUrl] = useState('')
  const [jarDownloading, setJarDownloading] = useState(false)
  const jarFileRef = useRef<HTMLInputElement>(null)

  const fetchProps = useCallback(async () => {
    setPropsLoading(true)
    try {
      const res = await client.get(`/mc/servers/${server.id}/properties`)
      setProps(res.data.data?.props || {})
      setRawProps(res.data.data?.raw || '')
    } catch { /* ignore */ }
    setPropsLoading(false)
  }, [server.id])

  useEffect(() => { fetchProps() }, [fetchProps])

  const saveProps = async () => {
    setPropsSaving(true)
    try {
      const raw = rawMode ? rawProps : Object.entries(props).map(([k, v]) => `${k}=${v}`).join('\n')
      await client.put(`/mc/servers/${server.id}/properties`, { raw })
    } catch { /* ignore */ }
    setPropsSaving(false)
  }

  const saveServer = async () => {
    setServerSaving(true)
    try {
      await client.put(`/mc/servers/${server.id}`, {
        memory_mb: Number(serverForm.memory_mb),
        port: Number(serverForm.port),
        motd: serverForm.motd,
        max_players: Number(serverForm.max_players),
      })
      onServerUpdate()
    } catch { /* ignore */ }
    setServerSaving(false)
  }

  const downloadJar = async () => {
    if (!jarUrl.trim()) return
    setJarDownloading(true)
    try {
      await client.post(`/mc/servers/${server.id}/jar/download`, { url: jarUrl.trim() })
      setJarUrl('')
    } catch { /* ignore */ }
    setJarDownloading(false)
  }

  const uploadJar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('jar', file)
    try {
      await client.post(`/mc/servers/${server.id}/jar/upload`, fd)
    } catch { /* ignore */ }
    e.target.value = ''
  }

  const handleDelete = async () => {
    try {
      await client.delete(`/mc/servers/${server.id}`)
      onDelete()
    } catch { /* ignore */ }
  }

  return (
    <div className="p-6 space-y-6 overflow-y-auto">
      {/* Server settings */}
      <div className="card">
        <h4 className="font-semibold text-slate-200 mb-4 flex items-center gap-2">
          <Settings size={14} className="text-cyber-400" />
          Sunucu Ayarları
        </h4>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Bellek (MB)</label>
            <input
              type="number"
              className="input w-full"
              value={serverForm.memory_mb}
              onChange={e => setServerForm({ ...serverForm, memory_mb: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Port</label>
            <input
              type="number"
              className="input w-full"
              value={serverForm.port}
              onChange={e => setServerForm({ ...serverForm, port: Number(e.target.value) })}
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-400 mb-1.5">MOTD</label>
            <input
              className="input w-full"
              value={serverForm.motd}
              onChange={e => setServerForm({ ...serverForm, motd: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Max Oyuncu</label>
            <input
              type="number"
              className="input w-full"
              value={serverForm.max_players}
              onChange={e => setServerForm({ ...serverForm, max_players: Number(e.target.value) })}
            />
          </div>
        </div>
        <button onClick={saveServer} disabled={serverSaving} className="btn-primary mt-4 flex items-center gap-2">
          {serverSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          Kaydet
        </button>
      </div>

      {/* JAR management */}
      <div className="card">
        <h4 className="font-semibold text-slate-200 mb-4 flex items-center gap-2">
          <Hammer size={14} className="text-cyber-400" />
          JAR Yönetimi
        </h4>
        <div className="flex gap-2 mb-3">
          <input
            className="input flex-1"
            placeholder="JAR URL girin..."
            value={jarUrl}
            onChange={e => setJarUrl(e.target.value)}
          />
          <button onClick={downloadJar} disabled={jarDownloading || !jarUrl.trim()} className="btn-primary flex items-center gap-2 text-sm flex-shrink-0">
            {jarDownloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            İndir
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => jarFileRef.current?.click()} className="btn flex items-center gap-2 text-sm bg-surface-700 hover:bg-surface-600 text-slate-300">
            <Upload size={13} />
            Dosya Yükle
          </button>
          <span className="text-xs text-slate-500">veya .jar dosyası seçin</span>
          <input ref={jarFileRef} type="file" accept=".jar" className="hidden" onChange={uploadJar} />
        </div>
      </div>

      {/* server.properties */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-slate-200 flex items-center gap-2">
            <Settings size={14} className="text-cyber-400" />
            server.properties
          </h4>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRawMode(!rawMode)}
              className="px-2.5 py-1 text-xs rounded-lg border border-surface-600/50 text-slate-400 hover:text-slate-200 transition-colors"
            >
              {rawMode ? 'Tablo Görünümü' : 'Ham Metin'}
            </button>
            <button onClick={fetchProps} disabled={propsLoading} className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
              <RefreshCw size={12} className={propsLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {rawMode ? (
          <textarea
            className="input w-full font-mono text-xs"
            rows={14}
            value={rawProps}
            onChange={e => setRawProps(e.target.value)}
          />
        ) : (
          <div className="rounded-xl border border-surface-700/50 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-800/50">
                  <th className="text-left px-3 py-2 text-xs font-medium text-slate-500 w-1/2">Anahtar</th>
                  <th className="text-left px-3 py-2 text-xs font-medium text-slate-500">Değer</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(props).map(([key, value]) => (
                  <tr key={key} className="border-t border-surface-700/50 hover:bg-surface-800/30">
                    <td className="px-3 py-2 text-slate-400 font-mono text-xs">{key}</td>
                    <td className="px-3 py-2">
                      <input
                        className="bg-transparent border-none outline-none text-xs text-slate-200 font-mono w-full focus:bg-surface-700/50 focus:px-1 rounded transition-all"
                        value={value}
                        onChange={e => setProps({ ...props, [key]: e.target.value })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {Object.keys(props).length === 0 && (
              <div className="px-3 py-6 text-center text-xs text-slate-500">
                server.properties bulunamadı. Sunucu çalıştırıldıktan sonra oluşturulacak.
              </div>
            )}
          </div>
        )}

        <button onClick={saveProps} disabled={propsSaving} className="btn-primary mt-3 flex items-center gap-2">
          {propsSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          Kaydet
        </button>
      </div>

      {/* Danger zone */}
      <div className="card border-red-500/20">
        <h4 className="font-semibold text-red-400 mb-3 flex items-center gap-2">
          <AlertTriangle size={14} />
          Tehlikeli Bölge
        </h4>
        <p className="text-sm text-slate-500 mb-4">
          Bu işlem sunucuyu ve tüm verilerini kalıcı olarak siler. Sunucu durdurulmuş olmalıdır.
        </p>
        {!deleteConfirm ? (
          <button onClick={() => setDeleteConfirm(true)} className="px-4 py-2 rounded-xl text-sm font-medium text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-colors flex items-center gap-2">
            <Trash2 size={13} />
            Sunucuyu Sil
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-sm text-red-400">Emin misiniz?</span>
            <button onClick={handleDelete} className="px-4 py-2 rounded-xl text-sm font-medium bg-red-500 hover:bg-red-600 text-white transition-colors flex items-center gap-2">
              <Trash2 size={13} />
              Evet, Sil
            </button>
            <button onClick={() => setDeleteConfirm(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-200 transition-colors">
              İptal
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ---- Tab: Dünya ----
function WorldTab({ server }: { server: MCServer }) {
  const worldFileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function uploadWorld(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.endsWith('.zip')) { setErr('Sadece .zip dosyası yüklenebilir'); return }
    setUploading(true); setMsg(''); setErr('')
    try {
      const fd = new FormData()
      fd.append('world', file)
      await client.post(`/mc/servers/${server.id}/world/upload`, fd)
      setMsg(`✓ "${file.name}" başarıyla yüklendi ve açıldı`)
    } catch (e: any) {
      setErr(e?.response?.data?.error || 'Yükleme başarısız')
    } finally {
      setUploading(false)
      if (worldFileRef.current) worldFileRef.current.value = ''
    }
  }

  return (
    <div className="p-6 space-y-6 overflow-y-auto">
      <div className="card space-y-4">
        <div>
          <h4 className="font-semibold text-slate-200 mb-1 flex items-center gap-2">
            <Globe size={14} className="text-cyber-400" />
            Dünya Yükle
          </h4>
          <p className="text-xs text-slate-500">
            Dünyayı <span className="font-mono text-slate-400">.zip</span> olarak sıkıştırıp yükleyin.
            Zip içindeki dosyalar sunucu klasörüne açılır.
          </p>
          <div className="mt-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
            ⚠️ Yükleme öncesinde sunucuyu durdurun. Aynı isimli klasörler üzerine yazılır.
          </div>
        </div>

        {msg && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400">{msg}</div>}
        {err && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">{err}</div>}

        <div className="flex items-center gap-3">
          <button
            onClick={() => worldFileRef.current?.click()}
            disabled={uploading}
            className="btn-primary flex items-center gap-2"
          >
            {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            {uploading ? 'Yükleniyor...' : 'Dünya Zip Seç'}
          </button>
          <span className="text-xs text-slate-500">sadece .zip</span>
          <input ref={worldFileRef} type="file" accept=".zip" className="hidden" onChange={uploadWorld} />
        </div>

        <div className="border-t border-surface-700/40 pt-4 space-y-2">
          <p className="text-xs font-mono text-slate-500">// Hazırlama talimatları</p>
          <ol className="text-xs text-slate-500 space-y-1 list-decimal list-inside">
            <li>Dünya klasörünü (genellikle <code className="text-slate-400">world/</code>) zip'leyin</li>
            <li>Sunucuyu durdurun</li>
            <li>"Dünya Zip Seç" ile yükleyin</li>
            <li>Sunucuyu başlatın — dünya otomatik yüklenir</li>
          </ol>
        </div>
      </div>
    </div>
  )
}

// ---- Main page ----
const TABS = [
  { key: 'console', label: 'Konsol', icon: MonitorPlay },
  { key: 'players', label: 'Oyuncular', icon: Users },
  { key: 'plugins', label: 'Eklentiler', icon: Plug },
  { key: 'backups', label: 'Yedekler', icon: Archive },
  { key: 'world', label: 'Dünya', icon: Globe },
  { key: 'settings', label: 'Ayarlar', icon: Settings },
]

export function GameServerPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [server, setServer] = useState<MCServer | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('console')
  const [actionLoading, setActionLoading] = useState(false)

  const fetchServer = useCallback(async () => {
    try {
      const res = await client.get(`/mc/servers/${id}`)
      setServer(res.data.data)
    } catch {
      navigate('/game')
    } finally {
      setLoading(false)
    }
  }, [id, navigate])

  useEffect(() => {
    fetchServer()
    const t = setInterval(fetchServer, 5000)
    return () => clearInterval(t)
  }, [fetchServer])

  const doAction = async (action: string) => {
    if (!server) return
    setActionLoading(true)
    try {
      await client.post(`/mc/servers/${server.id}/action/${action}`)
      setTimeout(fetchServer, 500)
    } catch { /* ignore */ }
    setActionLoading(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={24} className="animate-spin text-cyber-400" />
      </div>
    )
  }

  if (!server) return null

  const status = server.status
  const isStopped = status === 'stopped'
  const isRunning = status === 'running'
  const isBusy = status === 'starting' || status === 'stopping'

  return (
    <div className="flex flex-col h-full" style={{ minHeight: 0 }}>
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-surface-600/40 bg-surface-900/30 flex-shrink-0">
        <button
          onClick={() => navigate('/game')}
          className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-surface-700/60 rounded-lg transition-colors"
        >
          <ArrowLeft size={16} />
        </button>
        <div className="w-8 h-8 rounded-lg bg-surface-800 border border-cyber-600/50 flex items-center justify-center flex-shrink-0">
          <Gamepad2 size={14} className="text-cyber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-slate-100 text-lg leading-tight">{server.name}</h1>
            {statusBadge(status)}
          </div>
          <p className="text-xs text-slate-500 font-mono">{server.type} {server.version} · :{server.port} · {server.memory_mb}MB</p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => doAction('start')}
            disabled={!isStopped || actionLoading || isBusy}
            className="p-2 rounded-lg text-emerald-400 hover:bg-emerald-500/10 border border-emerald-500/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Başlat"
          >
            <Play size={14} />
          </button>
          <button
            onClick={() => doAction('stop')}
            disabled={!isRunning || actionLoading || isBusy}
            className="p-2 rounded-lg text-amber-400 hover:bg-amber-500/10 border border-amber-500/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Durdur"
          >
            <Square size={14} />
          </button>
          <button
            onClick={() => doAction('restart')}
            disabled={(!isRunning && !isStopped) || actionLoading}
            className="p-2 rounded-lg text-blue-400 hover:bg-blue-500/10 border border-blue-500/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Yeniden Başlat"
          >
            <RotateCcw size={14} className={actionLoading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={() => doAction('kill')}
            disabled={isStopped || actionLoading}
            className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 border border-red-500/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Kill"
          >
            <Zap size={14} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-surface-600/40 bg-surface-900/20 flex-shrink-0">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
              tab === t.key
                ? 'text-cyber-400 border-cyber-400 bg-cyber-500/5'
                : 'text-slate-500 border-transparent hover:text-slate-300 hover:bg-surface-700/30'
            }`}
          >
            <t.icon size={13} />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-auto" style={{ minHeight: 0 }}>
        {tab === 'console' && <div className="h-full flex flex-col" style={{ minHeight: 0 }}><ConsoleTab server={server} /></div>}
        {tab === 'players' && <PlayersTab server={server} />}
        {tab === 'plugins' && <PluginsTab server={server} />}
        {tab === 'backups' && <BackupsTab server={server} />}
        {tab === 'world' && <WorldTab server={server} />}
        {tab === 'settings' && (
          <SettingsTab
            server={server}
            onServerUpdate={fetchServer}
            onDelete={() => navigate('/game')}
          />
        )}
      </div>
    </div>
  )
}
