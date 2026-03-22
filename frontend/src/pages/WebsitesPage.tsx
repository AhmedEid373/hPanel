import { useEffect, useState, useRef } from 'react'
import client from '../api/client'
import {
  Globe, Plus, RefreshCw, Loader2, ShieldCheck,
  ShieldOff, Power, PowerOff, Trash2, ChevronRight, X,
  ExternalLink, Code2, FileText, Zap, ArrowRight,
  CheckCircle, Terminal, Lock,
  MoreVertical, Copy, AlertCircle, Wand2
} from 'lucide-react'
import { WebsiteWizard } from '../components/websites/WebsiteWizard'

interface Website {
  id: string
  domain: string
  type: 'static' | 'php' | 'proxy' | 'redirect'
  root: string
  proxy_pass: string
  redirect_to: string
  enabled: boolean
  ssl: boolean
  ssl_expiry: string
  ssl_days_left: number
  php_version: string
  created_at: string
  online: boolean
  config_path: string
}

const TYPE_META = {
  static: { label: 'Statik', icon: FileText, color: '#60a5fa' },
  php:    { label: 'PHP',    icon: Code2,    color: '#a78bfa' },
  proxy:  { label: 'Proxy',  icon: Zap,      color: '#fbbf24' },
  redirect: { label: 'Yönlendirme', icon: ArrowRight, color: '#94a3b8' },
}

type Modal = 'create' | 'logs' | 'config' | 'ssl' | null

export function WebsitesPage() {
  const [sites, setSites] = useState<Website[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<Modal>(null)
  const [selected, setSelected] = useState<Website | null>(null)
  const [pingMap, setPingMap] = useState<Record<string, boolean | null>>({})
  const [actionLoading, setActionLoading] = useState<string>('')
  const [logs, setLogs] = useState<string[]>([])
  const [logType, setLogType] = useState<'access' | 'error'>('access')
  const [configContent, setConfigContent] = useState('')
  const [configSaving, setConfigSaving] = useState(false)
  const [sslOutput, setSslOutput] = useState('')
  const [sslLoading, setSslLoading] = useState(false)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [showWizard, setShowWizard] = useState(false)
  const logsRef = useRef<HTMLDivElement>(null)

  async function load() {
    setLoading(true)
    try {
      const r = await client.get('/websites')
      setSites(r.data.data || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight
  }, [logs])

  async function pingAll(list: Website[]) {
    const map: Record<string, boolean | null> = {}
    list.forEach(s => { map[s.id] = null })
    setPingMap({ ...map })
    await Promise.all(list.map(async s => {
      try {
        const r = await client.get(`/websites/${s.id}/ping`)
        map[s.id] = r.data.data.online
      } catch { map[s.id] = false }
      setPingMap(p => ({ ...p, [s.id]: map[s.id] }))
    }))
  }

  useEffect(() => { if (sites.length > 0) pingAll(sites) }, [sites.length])

  async function toggle(site: Website) {
    setActionLoading(site.id + '-toggle')
    try {
      await client.post(`/websites/${site.id}/toggle`)
      await load()
    } finally { setActionLoading('') }
  }

  async function deleteSite(site: Website) {
    if (!confirm(`"${site.domain}" silinsin mi? Bu işlem geri alınamaz.`)) return
    setActionLoading(site.id + '-delete')
    try {
      await client.delete(`/websites/${site.id}`)
      await load()
    } finally { setActionLoading('') }
  }

  async function openLogs(site: Website) {
    setSelected(site)
    setLogs([])
    setModal('logs')
    fetchLogs(site.id, logType)
  }

  async function fetchLogs(id: string, type: 'access' | 'error') {
    try {
      const r = await client.get(`/websites/${id}/logs?type=${type}&lines=200`)
      setLogs(r.data.data || [])
    } catch { setLogs(['Log dosyası bulunamadı.']) }
  }

  async function openConfig(site: Website) {
    setSelected(site)
    setConfigContent('')
    setModal('config')
    try {
      const r = await client.get(`/websites/${site.id}/config`)
      setConfigContent(r.data.data.content)
    } catch { setConfigContent('# Config okunamadı') }
  }

  async function saveConfig() {
    if (!selected) return
    setConfigSaving(true)
    try {
      await client.put(`/websites/${selected.id}/config`, { content: configContent })
      setModal(null)
      await load()
    } catch (e: any) {
      alert(e?.response?.data?.error || 'Kayıt başarısız')
    } finally { setConfigSaving(false) }
  }

  async function requestSSL(site: Website) {
    setSelected(site)
    setSslOutput('')
    setSslLoading(true)
    setModal('ssl')
    try {
      const r = await client.post(`/websites/${site.id}/ssl`)
      setSslOutput(r.data.data.output || 'SSL alındı!')
      await load()
    } catch (e: any) {
      setSslOutput(e?.response?.data?.error || 'Hata oluştu')
    } finally { setSslLoading(false) }
  }

  function sslBadge(site: Website) {
    if (!site.ssl) return (
      <span className="badge text-xs" style={{ background: 'rgba(100,116,139,0.15)', color: '#64748b' }}>
        <ShieldOff size={10} /> HTTP
      </span>
    )
    const urgent = site.ssl_days_left < 7
    const warn = site.ssl_days_left < 30
    return (
      <span className="badge text-xs" style={{
        background: urgent ? 'rgba(239,68,68,0.15)' : warn ? 'rgba(251,191,36,0.15)' : 'rgba(34,197,94,0.12)',
        color: urgent ? '#f87171' : warn ? '#fbbf24' : '#4ade80'
      }}>
        <ShieldCheck size={10} />
        {site.ssl_days_left > 0 ? `${site.ssl_days_left}g` : 'Süresi doldu'}
      </span>
    )
  }

  function onlineDot(id: string) {
    const v = pingMap[id]
    if (v === null || v === undefined) return <span className="w-2 h-2 rounded-full bg-slate-600 animate-pulse inline-block" />
    return <span className={`w-2 h-2 rounded-full inline-block ${v ? 'bg-green-400' : 'bg-red-400'}`} />
  }

  const enabled = sites.filter(s => s.enabled)
  const disabled = sites.filter(s => !s.enabled)

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Globe size={20} className="text-slate-400" />
            <h1 className="text-xl font-bold text-white">Web Siteleri</h1>
          </div>
          <p className="text-xs text-slate-500">
            {enabled.length} aktif · {disabled.length} pasif · {sites.filter(s => pingMap[s.id] === true).length} çevrimiçi
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost p-2" title="Yenile">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setShowWizard(true)} className="btn-ghost flex items-center gap-2 border" style={{ borderColor: 'var(--t-border)', color: 'var(--t-accent)' }}>
            <Wand2 size={15} />
            Sihirbaz
          </button>
          <button onClick={() => setModal('create')} className="btn-primary flex items-center gap-2">
            <Plus size={15} />
            Yeni Site
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center h-40">
          <Loader2 size={24} className="animate-spin text-slate-500" />
        </div>
      )}

      {/* Empty */}
      {!loading && sites.length === 0 && (
        <div className="card text-center py-16">
          <Globe size={40} className="mx-auto mb-3 text-slate-600" />
          <p className="text-slate-400 font-medium">Henüz web sitesi yok</p>
          <p className="text-xs text-slate-600 mt-1 mb-4">İlk sitenizi oluşturun</p>
          <button onClick={() => setModal('create')} className="btn-primary inline-flex items-center gap-2">
            <Plus size={14} /> Yeni Site Oluştur
          </button>
        </div>
      )}

      {/* Sites grid */}
      {!loading && sites.length > 0 && (
        <div className="grid gap-3">
          {sites.map(site => {
            const meta = TYPE_META[site.type] || TYPE_META.static
            const TypeIcon = meta.icon
            const menuOpen = openMenu === site.id

            return (
              <div
                key={site.id}
                className="card group relative overflow-visible transition-all duration-200"
                style={{ opacity: site.enabled ? 1 : 0.6 }}
              >
                <div className="flex items-center gap-4">
                  {/* Type icon */}
                  <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: `${meta.color}15`, border: `1px solid ${meta.color}25` }}>
                    <TypeIcon size={18} style={{ color: meta.color }} />
                  </div>

                  {/* Domain info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-semibold text-slate-100 text-sm">{site.domain}</span>
                      {onlineDot(site.id)}
                      <span className="badge text-xs" style={{ background: `${meta.color}18`, color: meta.color }}>
                        {meta.label}
                      </span>
                      {sslBadge(site)}
                      {!site.enabled && (
                        <span className="badge text-xs" style={{ background: 'rgba(100,116,139,0.1)', color: '#64748b' }}>
                          Pasif
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      {site.type === 'proxy' ? (
                        <span className="font-mono truncate">{site.proxy_pass}</span>
                      ) : site.type === 'redirect' ? (
                        <span className="truncate">→ {site.redirect_to}</span>
                      ) : (
                        <span className="font-mono truncate">{site.root}</span>
                      )}
                      <span className="text-slate-700">·</span>
                      <span>{site.created_at}</span>
                    </div>
                  </div>

                  {/* SSL expiry bar */}
                  {site.ssl && site.ssl_days_left > 0 && (
                    <div className="hidden md:flex flex-col items-end gap-1 flex-shrink-0">
                      <div className="w-24 h-1.5 rounded-full bg-surface-700 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, (site.ssl_days_left / 90) * 100)}%`,
                            background: site.ssl_days_left < 7 ? '#f87171' : site.ssl_days_left < 30 ? '#fbbf24' : '#4ade80'
                          }}
                        />
                      </div>
                      <span className="text-xs text-slate-600">SSL {site.ssl_expiry}</span>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {/* Visit */}
                    <a
                      href={`${site.ssl ? 'https' : 'http'}://${site.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost p-2"
                      title="Ziyaret Et"
                    >
                      <ExternalLink size={14} />
                    </a>

                    {/* Logs */}
                    <button onClick={() => openLogs(site)} className="btn-ghost p-2" title="Loglar">
                      <Terminal size={14} />
                    </button>

                    {/* Config */}
                    <button onClick={() => openConfig(site)} className="btn-ghost p-2" title="Nginx Config">
                      <Code2 size={14} />
                    </button>

                    {/* Toggle */}
                    <button
                      onClick={() => toggle(site)}
                      disabled={!!actionLoading}
                      className={`p-2 rounded-lg transition-all duration-150 text-sm ${
                        site.enabled
                          ? 'text-slate-400 hover:text-amber-400 hover:bg-amber-500/10'
                          : 'text-slate-500 hover:text-green-400 hover:bg-green-500/10'
                      }`}
                      title={site.enabled ? 'Pasife Al' : 'Aktive Et'}
                    >
                      {actionLoading === site.id + '-toggle'
                        ? <Loader2 size={14} className="animate-spin" />
                        : site.enabled ? <PowerOff size={14} /> : <Power size={14} />
                      }
                    </button>

                    {/* More menu */}
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenu(menuOpen ? null : site.id)}
                        className="btn-ghost p-2"
                      >
                        <MoreVertical size={14} />
                      </button>
                      {menuOpen && (
                        <div
                          className="absolute right-0 top-9 z-50 w-44 rounded-xl border overflow-hidden shadow-xl"
                          style={{ background: 'var(--t-surface)', borderColor: 'var(--t-border)' }}
                        >
                          {!site.ssl && (
                            <button
                              onClick={() => { setOpenMenu(null); requestSSL(site) }}
                              className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-300 hover:bg-surface-700 transition-colors"
                            >
                              <Lock size={13} className="text-green-400" /> SSL Al (Let's Encrypt)
                            </button>
                          )}
                          <button
                            onClick={() => { setOpenMenu(null); openConfig(site) }}
                            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-300 hover:bg-surface-700 transition-colors"
                          >
                            <Code2 size={13} className="text-blue-400" /> Config Düzenle
                          </button>
                          <button
                            onClick={() => { navigator.clipboard.writeText(site.domain); setOpenMenu(null) }}
                            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-300 hover:bg-surface-700 transition-colors"
                          >
                            <Copy size={13} className="text-slate-400" /> Domain Kopyala
                          </button>
                          <div style={{ borderTop: '1px solid var(--t-border)' }} />
                          <button
                            onClick={() => { setOpenMenu(null); deleteSite(site) }}
                            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Click outside to close menu */}
      {openMenu && <div className="fixed inset-0 z-40" onClick={() => setOpenMenu(null)} />}

      {/* ── CREATE MODAL ── */}
      {modal === 'create' && <CreateModal onClose={() => setModal(null)} onCreated={load} />}
      {showWizard && <WebsiteWizard onClose={() => setShowWizard(false)} onCreated={load} />}

      {/* ── LOGS MODAL ── */}
      {modal === 'logs' && selected && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
          <div className="w-full max-w-4xl rounded-2xl overflow-hidden flex flex-col" style={{ background: 'var(--t-surface)', border: '1px solid var(--t-border)', maxHeight: '80vh' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--t-border)' }}>
              <div className="flex items-center gap-3">
                <Terminal size={16} className="text-slate-400" />
                <span className="font-mono text-sm text-slate-200">{selected.domain} — Loglar</span>
                <div className="flex gap-1">
                  {(['access', 'error'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => { setLogType(t); fetchLogs(selected.id, t) }}
                      className="px-2.5 py-1 rounded-lg text-xs transition-all"
                      style={{
                        background: logType === t ? 'color-mix(in srgb, var(--t-accent) 15%, transparent)' : 'transparent',
                        color: logType === t ? 'var(--t-accent)' : '#64748b',
                        border: `1px solid ${logType === t ? 'var(--t-accent)' : 'transparent'}`
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={() => setModal(null)} className="btn-ghost p-1.5"><X size={15} /></button>
            </div>
            <div
              ref={logsRef}
              className="flex-1 overflow-auto p-4 font-mono text-xs leading-5"
              style={{ background: '#050505' }}
            >
              {logs.length === 0 ? (
                <p className="text-slate-600">Log bulunamadı.</p>
              ) : logs.map((line, i) => (
                <div key={i} className="text-slate-400 hover:text-slate-200 hover:bg-white/3 px-1 rounded transition-colors">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── CONFIG MODAL ── */}
      {modal === 'config' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
          <div className="w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col" style={{ background: 'var(--t-surface)', border: '1px solid var(--t-border)', maxHeight: '85vh' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--t-border)' }}>
              <div className="flex items-center gap-2">
                <Code2 size={16} className="text-slate-400" />
                <span className="text-sm font-medium text-slate-200">Nginx Config — {selected.domain}</span>
              </div>
              <button onClick={() => setModal(null)} className="btn-ghost p-1.5"><X size={15} /></button>
            </div>
            <textarea
              className="flex-1 p-4 font-mono text-xs text-slate-300 resize-none outline-none"
              style={{ background: '#050505', minHeight: '400px' }}
              value={configContent}
              onChange={e => setConfigContent(e.target.value)}
              spellCheck={false}
            />
            <div className="flex items-center justify-between px-5 py-3 border-t" style={{ borderColor: 'var(--t-border)' }}>
              <p className="text-xs text-slate-500">Kaydetmeden önce nginx -t doğrulaması yapılır</p>
              <div className="flex gap-2">
                <button onClick={() => setModal(null)} className="btn-ghost text-xs">İptal</button>
                <button onClick={saveConfig} disabled={configSaving} className="btn-primary flex items-center gap-1.5 text-xs">
                  {configSaving ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />}
                  Kaydet & Yükle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SSL MODAL ── */}
      {modal === 'ssl' && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
          <div className="w-full max-w-lg rounded-2xl overflow-hidden" style={{ background: 'var(--t-surface)', border: '1px solid var(--t-border)' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--t-border)' }}>
              <div className="flex items-center gap-2">
                <Lock size={16} className="text-green-400" />
                <span className="text-sm font-medium text-slate-200">SSL Sertifikası — {selected.domain}</span>
              </div>
              {!sslLoading && <button onClick={() => setModal(null)} className="btn-ghost p-1.5"><X size={15} /></button>}
            </div>
            <div className="p-5">
              {sslLoading ? (
                <div className="flex flex-col items-center gap-3 py-8">
                  <Loader2 size={28} className="animate-spin text-green-400" />
                  <p className="text-sm text-slate-300">Let's Encrypt sertifikası alınıyor...</p>
                  <p className="text-xs text-slate-500">Bu 30-60 saniye sürebilir</p>
                </div>
              ) : (
                <pre className="font-mono text-xs text-slate-400 whitespace-pre-wrap bg-black/50 rounded-lg p-3 max-h-60 overflow-auto">
                  {sslOutput || 'Çıktı bekleniyor...'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Create Modal ──
function CreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    domain: '',
    type: 'static' as Website['type'],
    root: '',
    proxy_pass: '',
    redirect_to: '',
    php_version: '8.3',
    create_dir: true,
  })
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  function f<K extends keyof typeof form>(k: K, v: typeof form[K]) {
    setForm(prev => ({ ...prev, [k]: v }))
    if (k === 'domain' && !form.root) {
      setForm(prev => ({ ...prev, [k]: v as string, root: `/var/www/${v}` }))
    }
  }

  async function submit() {
    setCreating(true)
    setError('')
    try {
      await client.post('/websites', form)
      onCreated()
      onClose()
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Hata oluştu')
    } finally { setCreating(false) }
  }

  const types = [
    { id: 'static', label: 'Statik', desc: 'HTML/CSS/JS dosyaları', icon: FileText, color: '#60a5fa' },
    { id: 'php', label: 'PHP', desc: 'WordPress, Laravel vb.', icon: Code2, color: '#a78bfa' },
    { id: 'proxy', label: 'Reverse Proxy', desc: 'Node.js, Python, Go vb.', icon: Zap, color: '#fbbf24' },
    { id: 'redirect', label: 'Yönlendirme', desc: 'Başka URL\'ye yönlendir', icon: ArrowRight, color: '#94a3b8' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.75)' }}>
      <div className="w-full max-w-xl rounded-2xl overflow-hidden" style={{ background: 'var(--t-surface)', border: '1px solid var(--t-border)' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: 'var(--t-border)' }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--t-accent) 15%, transparent)' }}>
              <Globe size={16} style={{ color: 'var(--t-accent)' }} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-100">Yeni Web Sitesi</p>
              <p className="text-xs text-slate-500">Adım {step} / 2</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost p-1.5"><X size={15} /></button>
        </div>

        {/* Steps indicator */}
        <div className="flex px-6 py-3 gap-2" style={{ borderBottom: '1px solid var(--t-border)' }}>
          {[1, 2].map(s => (
            <div key={s} className="flex items-center gap-2">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all"
                style={{
                  background: s <= step ? 'var(--t-accent)' : 'var(--t-border)',
                  color: s <= step ? 'var(--t-accent-text)' : '#64748b'
                }}
              >{s}</div>
              <span className="text-xs" style={{ color: s === step ? 'var(--t-accent)' : '#64748b' }}>
                {s === 1 ? 'Site Türü' : 'Ayarlar'}
              </span>
              {s < 2 && <ChevronRight size={12} className="text-slate-600" />}
            </div>
          ))}
        </div>

        <div className="p-6">
          {/* Step 1: Type selection */}
          {step === 1 && (
            <div>
              <p className="text-xs text-slate-500 mb-3">Site türünü seçin:</p>
              <div className="grid grid-cols-2 gap-3">
                {types.map(t => {
                  const Icon = t.icon
                  const sel = form.type === t.id
                  return (
                    <button
                      key={t.id}
                      onClick={() => f('type', t.id as Website['type'])}
                      className="flex flex-col items-start gap-2 p-4 rounded-xl border-2 text-left transition-all duration-150 hover:scale-[1.02]"
                      style={{
                        borderColor: sel ? t.color : 'var(--t-border)',
                        background: sel ? `${t.color}12` : 'var(--t-surface2)',
                      }}
                    >
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${t.color}20` }}>
                        <Icon size={16} style={{ color: t.color }} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-200">{t.label}</p>
                        <p className="text-xs text-slate-500">{t.desc}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
              <div className="flex justify-end mt-5">
                <button onClick={() => setStep(2)} className="btn-primary flex items-center gap-2">
                  Devam <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Config */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Domain Adı *</label>
                <input
                  className="input"
                  placeholder="ornek.com veya sub.ornek.com"
                  value={form.domain}
                  onChange={e => {
                    const v = e.target.value.toLowerCase()
                    setForm(p => ({ ...p, domain: v, root: p.root || `/var/www/${v}` }))
                  }}
                  autoFocus
                />
              </div>

              {form.type === 'proxy' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Proxy Hedef *</label>
                  <input
                    className="input font-mono"
                    placeholder="http://localhost:3000"
                    value={form.proxy_pass}
                    onChange={e => f('proxy_pass', e.target.value)}
                  />
                </div>
              )}

              {form.type === 'redirect' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Yönlendir →</label>
                  <input
                    className="input"
                    placeholder="https://hedef.com"
                    value={form.redirect_to}
                    onChange={e => f('redirect_to', e.target.value)}
                  />
                </div>
              )}

              {(form.type === 'static' || form.type === 'php') && (
                <>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Web Dizini</label>
                    <input
                      className="input font-mono"
                      placeholder="/var/www/site.com"
                      value={form.root}
                      onChange={e => f('root', e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="create_dir"
                      checked={form.create_dir}
                      onChange={e => f('create_dir', e.target.checked)}
                      className="rounded"
                    />
                    <label htmlFor="create_dir" className="text-xs text-slate-400">
                      Dizin yoksa oluştur (placeholder sayfa ile)
                    </label>
                  </div>
                </>
              )}

              {form.type === 'php' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">PHP Sürümü</label>
                  <select className="input" value={form.php_version} onChange={e => f('php_version', e.target.value)}>
                    {['8.3', '8.2', '8.1', '8.0', '7.4'].map(v => (
                      <option key={v} value={v}>PHP {v}</option>
                    ))}
                  </select>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 text-red-400 text-xs p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                  <AlertCircle size={13} />
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button onClick={() => setStep(1)} className="btn-ghost text-xs">← Geri</button>
                <button
                  onClick={submit}
                  disabled={creating || !form.domain}
                  className="btn-primary flex items-center gap-2"
                >
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                  {creating ? 'Oluşturuluyor...' : 'Site Oluştur'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
