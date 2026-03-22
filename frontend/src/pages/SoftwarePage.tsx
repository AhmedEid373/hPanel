import { useEffect, useState, useRef } from 'react'
import client from '../api/client'
import {
  Play, Square, RotateCcw, RefreshCw, FileText,
  CheckCircle, XCircle, Loader2, Download, ChevronUp, X
} from 'lucide-react'

/* ───────── Types ───────── */
interface ServiceInfo {
  name: string; active: boolean; running: boolean
  enabled: boolean; status: string; installed: boolean
}
interface Package {
  id: string; label: string; category: string; desc: string; icon: string
  installed: boolean
  job?: { status: string; output: string; start_at: string }
}

/* ───────── Service helpers ───────── */
const SERVICE_LABELS: Record<string, string> = {
  nginx: 'Nginx', apache2: 'Apache2', mysql: 'MySQL', mariadb: 'MariaDB',
  postgresql: 'PostgreSQL', 'php8.3-fpm': 'PHP 8.3-FPM', 'php8.2-fpm': 'PHP 8.2-FPM',
  'php8.1-fpm': 'PHP 8.1-FPM', 'redis-server': 'Redis', memcached: 'Memcached',
  mongodb: 'MongoDB', postfix: 'Postfix', dovecot: 'Dovecot',
  fail2ban: 'Fail2ban', ufw: 'UFW', cron: 'Cron', ssh: 'SSH',
}
const SERVICE_GROUPS = [
  { label: 'Web', names: ['nginx', 'apache2'] },
  { label: 'Veritabanı', names: ['mysql', 'mariadb', 'postgresql', 'mongodb'] },
  { label: 'PHP', names: ['php8.3-fpm', 'php8.2-fpm', 'php8.1-fpm'] },
  { label: 'Önbellek', names: ['redis-server', 'memcached'] },
  { label: 'E-Posta', names: ['postfix', 'dovecot'] },
  { label: 'Sistem', names: ['fail2ban', 'ufw', 'cron', 'ssh'] },
]

/* ───────── Install Modal ───────── */
function InstallModal({ pkg, onClose, onDone }: {
  pkg: Package; onClose: () => void; onDone: () => void
}) {
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'failed'>(
    pkg.job?.status as any || 'idle'
  )
  const [output, setOutput] = useState(pkg.job?.output || '')
  const logRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [output])

  async function startInstall() {
    setStatus('running')
    setOutput('')
    try {
      await client.post(`/software/install/${pkg.id}`)
      poll()
    } catch (e: any) {
      setStatus('failed')
      setOutput(e?.response?.data?.error || 'Başlatma hatası')
    }
  }

  function poll() {
    const iv = setInterval(async () => {
      try {
        const r = await client.get(`/software/install/${pkg.id}/status`)
        const job = r.data?.data
        if (!job) return
        setOutput(job.output || '')
        if (job.status === 'done' || job.status === 'failed') {
          setStatus(job.status)
          clearInterval(iv)
          if (job.status === 'done') onDone()
        }
      } catch { clearInterval(iv) }
    }, 1500)
  }

  useEffect(() => {
    // Resume polling if already running
    if (pkg.job?.status === 'running') poll()
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-surface-800 rounded-xl border border-surface-600/50 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-surface-700/50">
          <span className="text-2xl">{pkg.icon}</span>
          <div className="flex-1">
            <h2 className="text-sm font-bold text-white">{pkg.label}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{pkg.desc}</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-300 rounded-lg">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col p-4 gap-3">
          {status === 'idle' && (
            <div className="flex flex-col items-center gap-4 py-8">
              <span className="text-5xl">{pkg.icon}</span>
              <div className="text-center">
                <p className="text-white font-semibold">{pkg.label} kurulsun mu?</p>
                <p className="text-xs text-slate-500 mt-1">{pkg.desc}</p>
              </div>
              <button onClick={startInstall} className="btn-primary flex items-center gap-2">
                <Download size={14} />
                Kurulumu Başlat
              </button>
            </div>
          )}

          {status !== 'idle' && (
            <>
              <div className="flex items-center gap-2">
                {status === 'running' && <Loader2 size={14} className="text-cyber-400 animate-spin" />}
                {status === 'done' && <CheckCircle size={14} className="text-emerald-400" />}
                {status === 'failed' && <XCircle size={14} className="text-red-400" />}
                <span className={`text-xs font-mono ${
                  status === 'running' ? 'text-cyber-400' :
                  status === 'done' ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {status === 'running' ? '// kuruluyor...' : status === 'done' ? '// kurulum tamamlandı' : '// kurulum başarısız'}
                </span>
              </div>
              <pre
                ref={logRef}
                className="flex-1 bg-surface-950 rounded-lg p-3 text-[11px] font-mono text-slate-300 overflow-y-auto min-h-48 max-h-96 whitespace-pre-wrap leading-relaxed"
              >
                {output || '...'}
              </pre>
              {(status === 'done' || status === 'failed') && (
                <div className="flex gap-2">
                  {status === 'failed' && (
                    <button onClick={startInstall} className="btn-primary text-xs flex items-center gap-1.5">
                      <RotateCcw size={12} /> Tekrar Dene
                    </button>
                  )}
                  <button onClick={onClose} className="btn-ghost text-xs">Kapat</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/* ───────── Main Page ───────── */
type Tab = 'services' | 'install'

export function SoftwarePage() {
  const [tab, setTab] = useState<Tab>('install')

  // Services
  const [services, setServices] = useState<ServiceInfo[]>([])
  const [svcLoading, setSvcLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({})
  const [logs, setLogs] = useState<Record<string, string>>({})
  const [logsOpen, setLogsOpen] = useState<Record<string, boolean>>({})
  const [logsLoading, setLogsLoading] = useState<Record<string, boolean>>({})

  // Packages
  const [packages, setPackages] = useState<Package[]>([])
  const [pkgLoading, setPkgLoading] = useState(false)
  const [selectedPkg, setSelectedPkg] = useState<Package | null>(null)

  /* ─── Services ─── */
  async function loadServices() {
    setSvcLoading(true)
    try {
      const r = await client.get('/software/services')
      setServices(r.data?.data ?? [])
    } finally { setSvcLoading(false) }
  }

  async function doAction(name: string, action: string) {
    setActionLoading(p => ({ ...p, [name]: true }))
    try {
      await client.post(`/software/services/${name}/${action}`)
      loadServices()
    } catch (e: any) {
      alert(e?.response?.data?.error || 'İşlem başarısız')
    } finally { setActionLoading(p => ({ ...p, [name]: false })) }
  }

  async function toggleLogs(name: string) {
    if (logsOpen[name]) { setLogsOpen(p => ({ ...p, [name]: false })); return }
    setLogsOpen(p => ({ ...p, [name]: true }))
    if (logs[name]) return
    setLogsLoading(p => ({ ...p, [name]: true }))
    try {
      const r = await client.get(`/software/services/${name}/logs`)
      setLogs(p => ({ ...p, [name]: r.data?.data?.logs || '' }))
    } finally { setLogsLoading(p => ({ ...p, [name]: false })) }
  }

  /* ─── Packages ─── */
  async function loadPackages() {
    setPkgLoading(true)
    try {
      const r = await client.get('/software/installable')
      setPackages(r.data?.data ?? [])
    } finally { setPkgLoading(false) }
  }

  useEffect(() => {
    if (tab === 'services') loadServices()
    else loadPackages()
  }, [tab])

  /* ─── Group packages by category ─── */
  const categories = packages.reduce<Record<string, Package[]>>((acc, pkg) => {
    if (!acc[pkg.category]) acc[pkg.category] = []
    acc[pkg.category].push(pkg)
    return acc
  }, {})

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 pt-4 border-b border-surface-700/40 flex-shrink-0">
        {[
          { id: 'install' as Tab, label: '📦 Kurulum' },
          { id: 'services' as Tab, label: '⚙️ Servisler' },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-medium rounded-t-lg transition-colors border-b-2 -mb-px ${
              tab === t.id
                ? 'text-cyber-400 border-cyber-400 bg-cyber-500/5'
                : 'text-slate-500 border-transparent hover:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">

        {/* ─── Install Tab ─── */}
        {tab === 'install' && (
          <>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h1 className="text-base font-bold text-white">Yazılım Kurulumu</h1>
                <p className="text-xs text-slate-500 font-mono mt-0.5">// tek tıkla kur</p>
              </div>
              <button onClick={loadPackages} disabled={pkgLoading} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
                <RefreshCw size={14} className={pkgLoading ? 'animate-spin' : ''} />
              </button>
            </div>

            {pkgLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={18} className="animate-spin text-slate-500" />
              </div>
            ) : (
              <div className="space-y-6">
                {Object.entries(categories).map(([cat, pkgs]) => (
                  <div key={cat}>
                    <h2 className="text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-3">{cat}</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {pkgs.map(pkg => {
                        const isRunning = pkg.job?.status === 'running'
                        return (
                          <div
                            key={pkg.id}
                            className={`relative flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer group ${
                              pkg.installed
                                ? 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40'
                                : 'bg-surface-800/50 border-surface-700/40 hover:border-cyber-500/30 hover:bg-cyber-500/5'
                            }`}
                            onClick={() => setSelectedPkg(pkg)}
                          >
                            <span className="text-2xl flex-shrink-0 mt-0.5">{pkg.icon}</span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white truncate">{pkg.label}</span>
                                {pkg.installed && (
                                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono bg-emerald-500/10 px-1.5 py-0.5 rounded flex-shrink-0">
                                    <CheckCircle size={9} />kurulu
                                  </span>
                                )}
                                {isRunning && (
                                  <span className="flex items-center gap-1 text-[10px] text-cyber-400 font-mono bg-cyber-500/10 px-1.5 py-0.5 rounded flex-shrink-0">
                                    <Loader2 size={9} className="animate-spin" />kuruluyor
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{pkg.desc}</p>
                            </div>
                            {!pkg.installed && (
                              <button
                                onClick={e => { e.stopPropagation(); setSelectedPkg(pkg) }}
                                className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-600 group-hover:text-cyber-400 group-hover:bg-cyber-500/10 transition-all opacity-0 group-hover:opacity-100"
                              >
                                <Download size={13} />
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ─── Services Tab ─── */}
        {tab === 'services' && (
          <>
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-base font-bold text-white">Servis Yönetimi</h1>
              <button onClick={loadServices} disabled={svcLoading} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
                <RefreshCw size={14} className={svcLoading ? 'animate-spin' : ''} />
              </button>
            </div>

            {svcLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={18} className="animate-spin text-slate-500" />
              </div>
            ) : (
              <div className="space-y-4">
                {SERVICE_GROUPS.map(group => {
                  const installed = group.names
                    .map(n => services.find(s => s.name === n))
                    .filter((s): s is ServiceInfo => !!s && s.installed)
                  if (!installed.length) return null
                  return (
                    <div key={group.label} className="card">
                      <h2 className="text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-3">{group.label}</h2>
                      <div className="space-y-1">
                        {installed.map(svc => (
                          <div key={svc.name}>
                            <div className="flex items-center gap-3 py-2 px-3 rounded-lg bg-surface-800/40 hover:bg-surface-700/30 transition-colors">
                              {svc.running
                                ? <CheckCircle size={14} className="text-emerald-400 flex-shrink-0" />
                                : <XCircle size={14} className="text-red-400/60 flex-shrink-0" />
                              }
                              <span className="flex-1 text-sm font-medium text-slate-200">{SERVICE_LABELS[svc.name] || svc.name}</span>
                              <span className={`text-[10px] font-mono hidden sm:block px-1.5 py-0.5 rounded ${svc.running ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-600 bg-surface-700'}`}>
                                {svc.running ? '● aktif' : '○ durdu'}
                              </span>
                              <div className="flex items-center gap-1">
                                {actionLoading[svc.name]
                                  ? <Loader2 size={13} className="text-cyber-400 animate-spin mx-1.5" />
                                  : <>
                                    {!svc.running && <button onClick={() => doAction(svc.name, 'start')} title="Başlat" className="p-1.5 text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"><Play size={11} /></button>}
                                    {svc.running && <button onClick={() => doAction(svc.name, 'stop')} title="Durdur" className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"><Square size={11} /></button>}
                                    <button onClick={() => doAction(svc.name, 'restart')} title="Yeniden başlat" className="p-1.5 text-slate-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors"><RotateCcw size={11} /></button>
                                    <button onClick={() => toggleLogs(svc.name)} title="Loglar" className={`p-1.5 rounded-lg transition-colors ${logsOpen[svc.name] ? 'text-cyber-400 bg-cyber-500/10' : 'text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10'}`}><FileText size={11} /></button>
                                  </>
                                }
                              </div>
                            </div>
                            {logsOpen[svc.name] && (
                              <div className="mt-1 rounded-lg bg-surface-950 border border-surface-700/30 overflow-hidden">
                                <div className="flex items-center justify-between px-3 py-1.5 border-b border-surface-700/30">
                                  <span className="text-[10px] font-mono text-slate-500">{SERVICE_LABELS[svc.name]} — son 100 satır</span>
                                  <button onClick={() => setLogsOpen(p => ({ ...p, [svc.name]: false }))} className="p-0.5 text-slate-600 hover:text-slate-300"><ChevronUp size={11} /></button>
                                </div>
                                {logsLoading[svc.name]
                                  ? <div className="p-3 text-xs text-slate-500 font-mono">// yükleniyor...</div>
                                  : <pre className="p-3 text-[11px] font-mono text-slate-400 overflow-x-auto max-h-48 overflow-y-auto whitespace-pre-wrap">{logs[svc.name] || '(boş)'}</pre>
                                }
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Install Modal */}
      {selectedPkg && (
        <InstallModal
          pkg={selectedPkg}
          onClose={() => setSelectedPkg(null)}
          onDone={() => { loadPackages(); setSelectedPkg(null) }}
        />
      )}
    </div>
  )
}
