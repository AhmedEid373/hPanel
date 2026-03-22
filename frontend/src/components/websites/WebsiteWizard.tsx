import { useState, useEffect, useRef, useCallback } from 'react'
import client from '../../api/client'
import { useAuthStore } from '../../store/authStore'
import {
  X, ChevronRight, ChevronLeft, Loader2, CheckCircle,
  Plus, Trash2, RefreshCw, Wand2, Globe, AlertCircle
} from 'lucide-react'

interface WizardLink { label: string; url: string; icon: string }
interface WizardSection { title: string; body: string; icon: string }

interface WizardConfig {
  template: string
  site_name: string
  tagline: string
  description: string
  btn_text: string
  btn_url: string
  email: string
  phone: string
  scheme: 'dark' | 'light'
  accent_color: string
  bg_color: string
  text_color: string
  links: WizardLink[]
  sections: WizardSection[]
  domain: string
  webroot: string
  create_nginx: boolean
}

interface Template {
  id: string; name: string; desc: string; emoji: string
}

const PRESETS = [
  { name: 'Neon',    accent: '#00ffe5', bg: '#020c0c', text: '#e0f7f5' },
  { name: 'Mavi',    accent: '#60a5fa', bg: '#090e1a', text: '#e0eaff' },
  { name: 'Mor',     accent: '#c084fc', bg: '#0f0a1a', text: '#ede5ff' },
  { name: 'Kırmızı', accent: '#f87171', bg: '#120909', text: '#ffe5e5' },
  { name: 'Yeşil',   accent: '#4ade80', bg: '#0a150a', text: '#e5ffe8' },
  { name: 'Altın',   accent: '#fbbf24', bg: '#12100a', text: '#fff8e0' },
  { name: 'Beyaz',   accent: '#111111', bg: '#ffffff', text: '#111111', light: true },
  { name: 'Kağıt',   accent: '#3b82f6', bg: '#f8f7f4', text: '#1e1e1e', light: true },
]

const STEPS = ['Şablon', 'İçerik', 'Tasarım', 'Yayınla']

function defaultConfig(): WizardConfig {
  return {
    template: 'landing',
    site_name: '', tagline: '', description: '',
    btn_text: 'Başlayın', btn_url: '#',
    email: '', phone: '',
    scheme: 'dark',
    accent_color: '#00ffe5',
    bg_color: '#020c0c',
    text_color: '#e0f7f5',
    links: [
      { label: 'Instagram', url: 'https://instagram.com', icon: '📸' },
      { label: 'Twitter', url: 'https://twitter.com', icon: '🐦' },
    ],
    sections: [
      { title: 'Birinci Bölüm', body: 'Açıklama metni buraya gelecek.', icon: '⚡' },
      { title: 'İkinci Bölüm', body: 'Başka bir açıklama metni.', icon: '🎯' },
      { title: 'Üçüncü Bölüm', body: 'Ve bir tane daha.', icon: '🔒' },
    ],
    domain: '', webroot: '', create_nginx: true,
  }
}

export function WebsiteWizard({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const [step, setStep] = useState(0)
  const [cfg, setCfg] = useState<WizardConfig>(defaultConfig())
  const [templates, setTemplates] = useState<Template[]>([])
  const [previewHTML, setPreviewHTML] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    client.get('/websites/wizard/templates').then(r => setTemplates(r.data.data || []))
  }, [])

  const refreshPreview = useCallback(async () => {
    setPreviewLoading(true)
    try {
      const res = await fetch('/api/websites/wizard/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken || ''}`
        },
        body: JSON.stringify(cfg)
      })
      const html = await res.text()
      setPreviewHTML(html)
    } finally {
      setPreviewLoading(false)
    }
  }, [cfg])

  useEffect(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current)
    previewTimer.current = setTimeout(refreshPreview, 600)
    return () => { if (previewTimer.current) clearTimeout(previewTimer.current) }
  }, [refreshPreview])

  useEffect(() => {
    if (previewHTML && iframeRef.current) {
      const doc = iframeRef.current.contentDocument
      if (doc) {
        doc.open()
        doc.write(previewHTML)
        doc.close()
      }
    }
  }, [previewHTML])

  function set<K extends keyof WizardConfig>(k: K, v: WizardConfig[K]) {
    setCfg(p => ({ ...p, [k]: v }))
  }

  function applyPreset(p: typeof PRESETS[0]) {
    setCfg(prev => ({
      ...prev,
      accent_color: p.accent,
      bg_color: p.bg,
      text_color: p.text,
      scheme: (p as any).light ? 'light' : 'dark',
    }))
  }

  function setSection(i: number, k: keyof WizardSection, v: string) {
    const arr = [...cfg.sections]
    arr[i] = { ...arr[i], [k]: v }
    set('sections', arr)
  }
  function addSection() { set('sections', [...cfg.sections, { title: '', body: '', icon: '✨' }]) }
  function removeSection(i: number) { set('sections', cfg.sections.filter((_, j) => j !== i)) }

  function setLink(i: number, k: keyof WizardLink, v: string) {
    const arr = [...cfg.links]
    arr[i] = { ...arr[i], [k]: v }
    set('links', arr)
  }
  function addLink() { set('links', [...cfg.links, { label: '', url: '', icon: '🔗' }]) }
  function removeLink(i: number) { set('links', cfg.links.filter((_, j) => j !== i)) }

  async function create() {
    setCreating(true)
    setError('')
    if (!cfg.webroot && cfg.domain) setCfg(p => ({ ...p, webroot: `/var/www/${cfg.domain}` }))
    try {
      await client.post('/websites/wizard/create', {
        ...cfg,
        webroot: cfg.webroot || `/var/www/${cfg.domain}`,
      })
      setDone(true)
      onCreated()
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Hata oluştu')
    } finally { setCreating(false) }
  }

  const showSections = !['linkbio'].includes(cfg.template)
  const showLinks = cfg.template === 'linkbio'

  return (
    <div className="fixed inset-0 z-50 flex" style={{ background: 'rgba(0,0,0,0.85)' }}>
      {/* Left panel */}
      <div
        className="flex flex-col w-full max-w-lg flex-shrink-0 overflow-hidden"
        style={{ background: 'var(--t-surface)', borderRight: '1px solid var(--t-border)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 flex-shrink-0" style={{ borderBottom: '1px solid var(--t-border)' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--t-accent) 15%, transparent)' }}>
              <Wand2 size={16} style={{ color: 'var(--t-accent)' }} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100">Site Oluşturucu</p>
              <p className="text-xs text-slate-500">Kodlama gerekmez</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost p-1.5"><X size={15} /></button>
        </div>

        {/* Step indicator */}
        <div className="flex items-center px-6 py-3 gap-0 flex-shrink-0" style={{ borderBottom: '1px solid var(--t-border)' }}>
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center">
              <button
                onClick={() => { if (i < step) setStep(i) }}
                className="flex items-center gap-1.5 text-xs font-medium transition-all"
                style={{ color: i === step ? 'var(--t-accent)' : i < step ? 'var(--t-text)' : '#475569' }}
              >
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0"
                  style={{
                    background: i === step ? 'var(--t-accent)' : i < step ? 'color-mix(in srgb, var(--t-accent) 20%, transparent)' : 'var(--t-border)',
                    color: i === step ? 'var(--t-accent-text)' : i < step ? 'var(--t-accent)' : '#475569',
                  }}
                >
                  {i < step ? '✓' : i + 1}
                </span>
                <span className="hidden sm:inline">{s}</span>
              </button>
              {i < STEPS.length - 1 && (
                <div className="w-6 h-px mx-1 flex-shrink-0" style={{ background: i < step ? 'var(--t-accent)' : 'var(--t-border)' }} />
              )}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* ── STEP 0: Template ── */}
          {step === 0 && (
            <div>
              <p className="text-xs text-slate-500 mb-4">Site türünüzü seçin:</p>
              <div className="grid grid-cols-2 gap-3">
                {templates.map(t => (
                  <button
                    key={t.id}
                    onClick={() => set('template', t.id)}
                    className="relative flex flex-col items-start gap-2 p-4 rounded-xl border-2 text-left transition-all duration-150 hover:scale-[1.02]"
                    style={{
                      borderColor: cfg.template === t.id ? 'var(--t-accent)' : 'var(--t-border)',
                      background: cfg.template === t.id
                        ? 'color-mix(in srgb, var(--t-accent) 10%, transparent)'
                        : 'var(--t-surface2)',
                    }}
                  >
                    {cfg.template === t.id && (
                      <div className="absolute top-2 right-2">
                        <CheckCircle size={14} style={{ color: 'var(--t-accent)' }} />
                      </div>
                    )}
                    <span className="text-2xl">{t.emoji}</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-200">{t.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{t.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── STEP 1: Content ── */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Site / Marka Adı *</label>
                <input className="input" placeholder="Örn: Acme Studio" value={cfg.site_name} onChange={e => set('site_name', e.target.value)} autoFocus />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  {cfg.template === 'soon' ? 'Alt Başlık' : 'Slogan / Tagline'}
                </label>
                <input className="input" placeholder="Kısa ve çarpıcı bir cümle" value={cfg.tagline} onChange={e => set('tagline', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Açıklama</label>
                <textarea className="input resize-none" rows={3} placeholder="Kendinizi veya sitenizi tanıtın..." value={cfg.description} onChange={e => set('description', e.target.value)} />
              </div>
              {(cfg.template === 'landing' || cfg.template === 'business') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Buton Metni</label>
                    <input className="input" placeholder="Başlayın" value={cfg.btn_text} onChange={e => set('btn_text', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Buton Linki</label>
                    <input className="input" placeholder="#features" value={cfg.btn_url} onChange={e => set('btn_url', e.target.value)} />
                  </div>
                </div>
              )}
              {(cfg.template === 'business' || cfg.template === 'soon' || cfg.template === 'portfolio') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">E-posta</label>
                    <input className="input" type="email" placeholder="info@..." value={cfg.email} onChange={e => set('email', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Telefon</label>
                    <input className="input" placeholder="+90 555..." value={cfg.phone} onChange={e => set('phone', e.target.value)} />
                  </div>
                </div>
              )}

              {showSections && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs text-slate-400">
                      {cfg.template === 'blog' ? 'Blog Yazıları' : cfg.template === 'portfolio' ? 'Projeler' : 'Bölümler / Özellikler'}
                    </label>
                    <button onClick={addSection} className="btn-ghost p-1.5 text-xs flex items-center gap-1">
                      <Plus size={12} /> Ekle
                    </button>
                  </div>
                  <div className="space-y-2">
                    {cfg.sections.map((s, i) => (
                      <div key={i} className="rounded-xl p-3 space-y-2" style={{ background: 'var(--t-surface2)', border: '1px solid var(--t-border)' }}>
                        <div className="flex gap-2">
                          <input className="input w-12 text-center px-1" placeholder="🎯" value={s.icon} onChange={e => setSection(i, 'icon', e.target.value)} />
                          <input className="input flex-1" placeholder="Başlık" value={s.title} onChange={e => setSection(i, 'title', e.target.value)} />
                          <button onClick={() => removeSection(i)} className="btn-danger p-2"><Trash2 size={12} /></button>
                        </div>
                        <textarea className="input resize-none text-xs" rows={2} placeholder="Kısa açıklama..." value={s.body} onChange={e => setSection(i, 'body', e.target.value)} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {showLinks && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs text-slate-400">Linkler</label>
                    <button onClick={addLink} className="btn-ghost p-1.5 text-xs flex items-center gap-1"><Plus size={12} /> Ekle</button>
                  </div>
                  <div className="space-y-2">
                    {cfg.links.map((l, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <input className="input w-12 text-center px-1" placeholder="🔗" value={l.icon} onChange={e => setLink(i, 'icon', e.target.value)} />
                        <input className="input flex-1" placeholder="Başlık" value={l.label} onChange={e => setLink(i, 'label', e.target.value)} />
                        <input className="input flex-1 font-mono text-xs" placeholder="https://..." value={l.url} onChange={e => setLink(i, 'url', e.target.value)} />
                        <button onClick={() => removeLink(i)} className="btn-danger p-2"><Trash2 size={12} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: Design ── */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs text-slate-400 mb-3">Hazır Renk Temaları</p>
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map(p => (
                    <button
                      key={p.name}
                      onClick={() => applyPreset(p)}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all hover:scale-105"
                      style={{
                        background: p.bg,
                        borderColor: cfg.accent_color === p.accent ? p.accent : 'transparent',
                        outline: cfg.accent_color === p.accent ? `2px solid ${p.accent}` : 'none',
                        outlineOffset: '2px',
                      }}
                    >
                      <div className="w-full h-5 rounded-md" style={{ background: p.accent }} />
                      <span className="text-[10px] font-medium" style={{ color: p.text }}>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Accent Rengi</label>
                  <div className="flex gap-2">
                    <input type="color" className="w-10 h-9 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--t-border)', background: 'var(--t-surface2)' }} value={cfg.accent_color} onChange={e => set('accent_color', e.target.value)} />
                    <input className="input flex-1 font-mono text-xs uppercase" value={cfg.accent_color} onChange={e => set('accent_color', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Arka Plan</label>
                  <div className="flex gap-2">
                    <input type="color" className="w-10 h-9 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--t-border)' }} value={cfg.bg_color} onChange={e => set('bg_color', e.target.value)} />
                    <input className="input flex-1 font-mono text-xs uppercase" value={cfg.bg_color} onChange={e => set('bg_color', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Yazı Rengi</label>
                  <div className="flex gap-2">
                    <input type="color" className="w-10 h-9 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--t-border)' }} value={cfg.text_color} onChange={e => set('text_color', e.target.value)} />
                    <input className="input flex-1 font-mono text-xs uppercase" value={cfg.text_color} onChange={e => set('text_color', e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Color preview */}
              <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'var(--t-border)' }}>
                <div className="p-3 flex items-center justify-between text-xs font-medium" style={{ background: cfg.bg_color, color: cfg.text_color }}>
                  <span>{cfg.site_name || 'Site Adı'}</span>
                  <span className="px-3 py-1 rounded-full font-bold text-xs" style={{ background: cfg.accent_color, color: cfg.bg_color }}>
                    {cfg.btn_text || 'Buton'}
                  </span>
                </div>
                <div className="p-3" style={{ background: `color-mix(in srgb, ${cfg.bg_color} 92%, ${cfg.text_color})`, borderTop: `1px solid ${cfg.accent_color}30` }}>
                  <div className="text-xs font-bold mb-1" style={{ color: cfg.accent_color }}>{cfg.tagline || 'Slogan'}</div>
                  <div className="text-xs opacity-70" style={{ color: cfg.text_color }}>{cfg.description || 'Açıklama...'}</div>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 3: Deploy ── */}
          {step === 3 && !done && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Domain *</label>
                <div className="relative">
                  <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    className="input pl-8"
                    placeholder="site.bilgicoderteam.tr"
                    value={cfg.domain}
                    onChange={e => {
                      const v = e.target.value.toLowerCase()
                      set('domain', v)
                      if (!cfg.webroot) set('webroot', `/var/www/${v}`)
                    }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Web Dizini</label>
                <input
                  className="input font-mono text-xs"
                  value={cfg.webroot}
                  onChange={e => set('webroot', e.target.value)}
                  placeholder={cfg.domain ? `/var/www/${cfg.domain}` : '/var/www/site.com'}
                />
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl" style={{ background: 'var(--t-surface2)', border: '1px solid var(--t-border)' }}>
                <input
                  type="checkbox"
                  id="nginx_chk"
                  checked={cfg.create_nginx}
                  onChange={e => set('create_nginx', e.target.checked)}
                  className="mt-0.5"
                />
                <label htmlFor="nginx_chk" className="text-xs text-slate-300 cursor-pointer">
                  <span className="font-medium">Nginx config oluştur ve aktive et</span>
                  <span className="block text-slate-500 mt-0.5">
                    {cfg.domain} için otomatik nginx yapılandırması oluşturur ve etkinleştirir
                  </span>
                </label>
              </div>

              {/* Summary card */}
              <div className="rounded-xl p-4 space-y-2.5" style={{ background: 'var(--t-surface2)', border: '1px solid var(--t-border)' }}>
                <p className="text-xs font-semibold text-slate-300 mb-3">Özet</p>
                {[
                  { label: 'Şablon', value: templates.find(t => t.id === cfg.template)?.name },
                  { label: 'Site Adı', value: cfg.site_name || '—' },
                  { label: 'Domain', value: cfg.domain || '—' },
                  { label: 'Dizin', value: cfg.webroot || `/var/www/${cfg.domain}` || '—' },
                ].map(row => (
                  <div key={row.label} className="flex justify-between text-xs">
                    <span className="text-slate-500">{row.label}</span>
                    <span className="text-slate-200 font-mono">{row.value}</span>
                  </div>
                ))}
              </div>

              {error && (
                <div className="flex items-center gap-2 text-red-400 text-xs p-3 rounded-xl" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
                  <AlertCircle size={13} /> {error}
                </div>
              )}
            </div>
          )}

          {/* ── Done ── */}
          {done && (
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--t-accent) 15%, transparent)' }}>
                <CheckCircle size={32} style={{ color: 'var(--t-accent)' }} />
              </div>
              <h3 className="text-lg font-bold text-slate-100 mb-2">Site Yayınlandı!</h3>
              <p className="text-sm text-slate-400 mb-4">{cfg.domain} başarıyla oluşturuldu</p>
              <a
                href={`http://${cfg.domain}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary inline-flex items-center gap-2 text-sm"
              >
                <Globe size={14} /> Siteyi Görüntüle
              </a>
            </div>
          )}
        </div>

        {/* Footer navigation */}
        {!done && (
          <div className="flex items-center justify-between px-6 py-4 flex-shrink-0" style={{ borderTop: '1px solid var(--t-border)' }}>
            <button
              onClick={() => setStep(s => Math.max(0, s - 1))}
              disabled={step === 0}
              className="btn-ghost flex items-center gap-1.5 text-sm disabled:opacity-30"
            >
              <ChevronLeft size={15} /> Geri
            </button>
            {step < STEPS.length - 1 ? (
              <button
                onClick={() => setStep(s => s + 1)}
                className="btn-primary flex items-center gap-1.5"
              >
                Devam <ChevronRight size={15} />
              </button>
            ) : (
              <button
                onClick={create}
                disabled={creating || !cfg.domain}
                className="btn-primary flex items-center gap-2"
              >
                {creating ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                {creating ? 'Oluşturuluyor...' : 'Yayınla'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right panel — live preview */}
      <div className="flex-1 flex flex-col min-w-0 hidden md:flex">
        <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ borderBottom: '1px solid var(--t-border)', background: 'var(--t-surface2)' }}>
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-400/60" />
              <div className="w-3 h-3 rounded-full bg-amber-400/60" />
              <div className="w-3 h-3 rounded-full bg-green-400/60" />
            </div>
            <span className="text-xs text-slate-500 font-mono ml-1">
              {cfg.domain ? `http://${cfg.domain}` : 'önizleme'}
            </span>
          </div>
          <button onClick={refreshPreview} className="btn-ghost p-1.5">
            <RefreshCw size={13} className={previewLoading ? 'animate-spin' : ''} />
          </button>
        </div>
        <div className="flex-1 relative">
          {previewLoading && (
            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none" style={{ background: 'rgba(0,0,0,0.3)' }}>
              <Loader2 size={20} className="animate-spin text-slate-400" />
            </div>
          )}
          <iframe
            ref={iframeRef}
            className="w-full h-full border-0"
            title="Önizleme"
            sandbox="allow-scripts"
          />
        </div>
      </div>
    </div>
  )
}
