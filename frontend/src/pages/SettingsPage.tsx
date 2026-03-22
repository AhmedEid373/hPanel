import { useEffect, useState } from 'react'
import client from '../api/client'
import {
  Settings, Monitor, Mail, Shield, Archive,
  Bell, Save, Loader2, CheckCircle, AlertCircle,
  RefreshCw, Server, Palette, Check
} from 'lucide-react'
import { useThemeStore, THEMES, type ThemeId, type FontId, type RadiusId } from '../store/themeStore'

interface PanelSettings {
  // Panel
  panel_name: string
  panel_lang: string
  session_timeout: number
  login_message: string
  maintenance_mode: boolean
  // Sistem
  hostname: string
  timezone: string
  ntp_server: string
  // Mail
  mail_hostname: string
  mail_max_size_mb: number
  mail_rate_limit: number
  spam_filter_level: string
  // Güvenlik
  max_login_attempts: number
  login_lockout_min: number
  ip_whitelist: string
  force_2fa: boolean
  ssh_port: number
  // Yedekleme
  backup_enabled: boolean
  backup_cron: string
  backup_path: string
  backup_keep_days: number
  backup_compress: boolean
  // Bildirimler
  notify_email: string
  notify_on_login: boolean
  notify_on_attack: boolean
  notify_on_down: boolean
  webhook_url: string
}

interface SystemInfo {
  hostname: string
  timezone: string
  uptime: string
  kernel: string
  os: string
  cpu_count: number
}

type Tab = 'arayuz' | 'panel' | 'sistem' | 'mail' | 'guvenlik' | 'yedekleme' | 'bildirimler'

const tabs: { id: Tab; label: string; icon: typeof Settings }[] = [
  { id: 'arayuz', label: 'Arayüz', icon: Palette },
  { id: 'panel', label: 'Panel', icon: Monitor },
  { id: 'sistem', label: 'Sistem', icon: Server },
  { id: 'mail', label: 'Mail', icon: Mail },
  { id: 'guvenlik', label: 'Güvenlik', icon: Shield },
  { id: 'yedekleme', label: 'Yedekleme', icon: Archive },
  { id: 'bildirimler', label: 'Bildirimler', icon: Bell },
]

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none"
      style={{ background: checked ? 'var(--t-accent)' : 'var(--t-border)' }}
    >
      <span
        className="inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200"
        style={{ transform: checked ? 'translateX(18px)' : 'translateX(3px)' }}
      />
    </button>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-surface-700 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-200">{label}</p>
        {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('arayuz')
  const {
    themeId, font, radius, compact, animations,
    setTheme, setFont, setRadius, setCompact, setAnimations
  } = useThemeStore()
  const [settings, setSettings] = useState<PanelSettings | null>(null)
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null)
  const [timezones, setTimezones] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [testMsg, setTestMsg] = useState('')

  useEffect(() => {
    Promise.all([
      client.get('/settings'),
      client.get('/settings/system-info'),
      client.get('/settings/timezones'),
    ]).then(([s, si, tz]) => {
      setSettings(s.data.data)
      setSysInfo(si.data.data)
      setTimezones(tz.data.data || [])
    }).finally(() => setLoading(false))
  }, [])

  function set<K extends keyof PanelSettings>(key: K, val: PanelSettings[K]) {
    setSettings(prev => prev ? { ...prev, [key]: val } : prev)
  }

  async function handleSave() {
    if (!settings) return
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      await client.put('/settings', settings)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Kayıt başarısız')
    } finally {
      setSaving(false)
    }
  }

  async function testBackup() {
    setTestMsg('')
    try {
      const r = await client.post('/settings/test-backup')
      setTestMsg('✓ ' + r.data.data.message)
    } catch (e: any) {
      setTestMsg('✗ ' + (e?.response?.data?.error || 'Hata'))
    }
  }

  function uptimeHuman(seconds: string) {
    const s = parseFloat(seconds)
    if (isNaN(s)) return seconds
    const d = Math.floor(s / 86400)
    const h = Math.floor((s % 86400) / 3600)
    const m = Math.floor((s % 3600) / 60)
    const parts = []
    if (d > 0) parts.push(`${d}g`)
    if (h > 0) parts.push(`${h}s`)
    parts.push(`${m}d`)
    return parts.join(' ')
  }

  if (loading || !settings) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-slate-500" />
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Settings size={20} className="text-slate-400" />
          <h1 className="text-xl font-bold text-white">Ayarlar</h1>
        </div>
        <div className="flex items-center gap-3">
          {saved && (
            <div className="flex items-center gap-1.5 text-green-400 text-sm">
              <CheckCircle size={14} />
              Kaydedildi
            </div>
          )}
          {error && (
            <div className="flex items-center gap-1.5 text-red-400 text-sm">
              <AlertCircle size={14} />
              {error}
            </div>
          )}
          <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </div>

      <div className="flex gap-1 mb-6 bg-surface-800 border border-surface-600 rounded-xl p-1 overflow-x-auto">
        {tabs.map(t => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-150 ${
                tab === t.id
                  ? 'bg-surface-600 text-slate-100'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          )
        })}
      </div>

      <div className="card">
        {/* ARAYÜZ */}
        {tab === 'arayuz' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-5 flex items-center gap-2">
              <Palette size={15} className="text-slate-400" />
              Arayüz & Tema Ayarları
            </h2>

            {/* Theme grid */}
            <div className="mb-6">
              <p className="text-xs text-slate-500 mb-3 uppercase tracking-wider font-medium">Renk Teması</p>
              <div className="grid grid-cols-3 gap-3">
                {THEMES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id as ThemeId)}
                    className="relative group rounded-xl overflow-hidden border-2 transition-all duration-150 hover:scale-[1.02]"
                    style={{
                      borderColor: themeId === t.id ? t.accent : 'transparent',
                      background: t.bg,
                    }}
                  >
                    {/* Preview bars */}
                    <div className="p-3 pb-2">
                      <div className="flex gap-1.5 mb-2">
                        <div className="h-2 rounded-full flex-1" style={{ background: t.surface }} />
                        <div className="h-2 rounded-full w-6" style={{ background: t.accent }} />
                      </div>
                      <div className="h-1.5 rounded-full mb-1.5" style={{ background: t.surface }} />
                      <div className="h-1.5 rounded-full w-3/4" style={{ background: t.border }} />
                      <div className="flex items-center gap-1.5 mt-2">
                        <div className="h-4 w-10 rounded-md" style={{ background: t.accent }} />
                        <div className="h-4 w-14 rounded-md" style={{ background: t.surface }} />
                      </div>
                    </div>
                    {/* Name */}
                    <div
                      className="px-3 py-2 flex items-center justify-between"
                      style={{ background: t.surface, borderTop: `1px solid ${t.border}` }}
                    >
                      <span className="text-xs font-medium" style={{ color: themeId === t.id ? t.accent : '#94a3b8' }}>
                        {t.name}
                      </span>
                      {themeId === t.id && (
                        <Check size={12} style={{ color: t.accent }} />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Font */}
            <div className="mb-5">
              <p className="text-xs text-slate-500 mb-3 uppercase tracking-wider font-medium">Yazı Tipi</p>
              <div className="flex gap-2 flex-wrap">
                {([
                  { id: 'system', label: 'Sistem', preview: 'Aa' },
                  { id: 'mono', label: 'Monospace', preview: 'Aa' },
                  { id: 'rounded', label: 'Yuvarlak', preview: 'Aa' },
                ] as { id: FontId; label: string; preview: string }[]).map(f => (
                  <button
                    key={f.id}
                    onClick={() => setFont(f.id)}
                    className="flex flex-col items-center gap-1.5 px-5 py-3 rounded-xl border transition-all duration-150"
                    style={{
                      background: font === f.id ? 'color-mix(in srgb, var(--t-accent) 12%, transparent)' : 'var(--t-surface2)',
                      borderColor: font === f.id ? 'var(--t-accent)' : 'var(--t-border)',
                      fontFamily: f.id === 'mono' ? 'monospace' : f.id === 'rounded' ? 'ui-rounded, sans-serif' : 'inherit',
                    }}
                  >
                    <span className="text-xl font-bold text-slate-200">{f.preview}</span>
                    <span className="text-xs text-slate-400">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Radius */}
            <div className="mb-5">
              <p className="text-xs text-slate-500 mb-3 uppercase tracking-wider font-medium">Köşe Yuvarlama</p>
              <div className="flex gap-2">
                {([
                  { id: 'sharp', label: 'Keskin', r: '4px' },
                  { id: 'normal', label: 'Normal', r: '10px' },
                  { id: 'round', label: 'Yuvarlak', r: '18px' },
                ] as { id: RadiusId; label: string; r: string }[]).map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setRadius(opt.id)}
                    className="flex flex-col items-center gap-2 px-5 py-3 border transition-all duration-150"
                    style={{
                      borderRadius: opt.r,
                      background: radius === opt.id ? 'color-mix(in srgb, var(--t-accent) 12%, transparent)' : 'var(--t-surface2)',
                      borderColor: radius === opt.id ? 'var(--t-accent)' : 'var(--t-border)',
                    }}
                  >
                    <div className="w-10 h-6 border-2" style={{ borderRadius: opt.r, borderColor: radius === opt.id ? 'var(--t-accent)' : 'var(--t-border)' }} />
                    <span className="text-xs text-slate-400">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--t-border)' }}>
              <Field label="Kompakt Mod" hint="Daha küçük padding ve yazı boyutu">
                <Toggle checked={compact} onChange={setCompact} />
              </Field>
              <Field label="Animasyonlar" hint="Hover ve geçiş animasyonları">
                <Toggle checked={animations} onChange={setAnimations} />
              </Field>
            </div>
          </div>
        )}

        {/* PANEL */}
        {tab === 'panel' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Monitor size={15} className="text-slate-400" />
              Panel Ayarları
            </h2>
            <Field label="Panel Adı" hint="Tarayıcı başlığında ve login sayfasında görünür">
              <input
                className="input w-48"
                value={settings.panel_name}
                onChange={e => set('panel_name', e.target.value)}
              />
            </Field>
            <Field label="Dil" hint="Arayüz dili">
              <select className="input w-36" value={settings.panel_lang} onChange={e => set('panel_lang', e.target.value)}>
                <option value="tr">Türkçe</option>
                <option value="en">English</option>
              </select>
            </Field>
            <Field label="Oturum Süresi (dk)" hint="Hareketsizlik sonrası oturum kapanır">
              <input
                className="input w-28"
                type="number"
                min={5}
                max={1440}
                value={settings.session_timeout}
                onChange={e => set('session_timeout', +e.target.value)}
              />
            </Field>
            <Field label="Login Mesajı" hint="Giriş sayfasında gösterilecek duyuru (boş bırakılabilir)">
              <input
                className="input w-72"
                placeholder="Örn: Bakım çalışması sürüyor..."
                value={settings.login_message}
                onChange={e => set('login_message', e.target.value)}
              />
            </Field>
            <Field label="Bakım Modu" hint="Aktifken yalnızca adminler girebilir">
              <Toggle checked={settings.maintenance_mode} onChange={v => set('maintenance_mode', v)} />
            </Field>
          </div>
        )}

        {/* SİSTEM */}
        {tab === 'sistem' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Server size={15} className="text-slate-400" />
              Sistem Bilgisi & Ayarları
            </h2>
            {sysInfo && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-5 p-3 bg-surface-700 rounded-lg">
                {[
                  { label: 'İşletim Sistemi', value: sysInfo.os },
                  { label: 'Kernel', value: sysInfo.kernel },
                  { label: 'CPU Sayısı', value: sysInfo.cpu_count + ' çekirdek' },
                  { label: 'Mevcut Hostname', value: sysInfo.hostname },
                  { label: 'Mevcut Timezone', value: sysInfo.timezone },
                  { label: 'Uptime', value: uptimeHuman(sysInfo.uptime) },
                ].map(item => (
                  <div key={item.label}>
                    <p className="text-xs text-slate-500">{item.label}</p>
                    <p className="text-sm text-slate-200 font-medium truncate">{item.value}</p>
                  </div>
                ))}
              </div>
            )}
            <Field label="Hostname" hint="Sunucu hostname'i (hostnamectl ile uygulanır)">
              <input className="input w-56" value={settings.hostname} onChange={e => set('hostname', e.target.value)} />
            </Field>
            <Field label="Zaman Dilimi" hint="timedatectl ile uygulanır">
              <select
                className="input w-56"
                value={settings.timezone}
                onChange={e => set('timezone', e.target.value)}
              >
                {timezones.map(tz => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </Field>
            <Field label="NTP Sunucusu" hint="Zaman senkronizasyonu için">
              <input className="input w-56" value={settings.ntp_server} onChange={e => set('ntp_server', e.target.value)} />
            </Field>
          </div>
        )}

        {/* MAİL */}
        {tab === 'mail' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Mail size={15} className="text-slate-400" />
              Mail Sunucu Ayarları
            </h2>
            <Field label="Mail Hostname" hint="Postfix myhostname değeri">
              <input className="input w-64" value={settings.mail_hostname} onChange={e => set('mail_hostname', e.target.value)} />
            </Field>
            <Field label="Max Mesaj Boyutu (MB)" hint="message_size_limit (Postfix)">
              <input className="input w-28" type="number" min={1} max={100} value={settings.mail_max_size_mb} onChange={e => set('mail_max_size_mb', +e.target.value)} />
            </Field>
            <Field label="Saatlik Gönderim Limiti" hint="Hesap başına saat başı maksimum mail">
              <input className="input w-28" type="number" min={1} max={1000} value={settings.mail_rate_limit} onChange={e => set('mail_rate_limit', +e.target.value)} />
            </Field>
            <Field label="Spam Filtresi Seviyesi" hint="Yüksek = daha sıkı filtreleme">
              <select className="input w-36" value={settings.spam_filter_level} onChange={e => set('spam_filter_level', e.target.value)}>
                <option value="off">Kapalı</option>
                <option value="low">Düşük</option>
                <option value="medium">Orta</option>
                <option value="high">Yüksek</option>
              </select>
            </Field>
          </div>
        )}

        {/* GÜVENLİK */}
        {tab === 'guvenlik' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Shield size={15} className="text-slate-400" />
              Güvenlik Ayarları
            </h2>
            <Field label="Max Giriş Denemesi" hint="Bu kadar yanlış denemeden sonra hesap kilitlenir">
              <input className="input w-24" type="number" min={1} max={20} value={settings.max_login_attempts} onChange={e => set('max_login_attempts', +e.target.value)} />
            </Field>
            <Field label="Kilit Süresi (dk)" hint="Hesap kilidi ne kadar süre devam eder">
              <input className="input w-24" type="number" min={1} max={1440} value={settings.login_lockout_min} onChange={e => set('login_lockout_min', +e.target.value)} />
            </Field>
            <Field label="SSH Portu" hint="Bilgi amaçlı — yalnızca kayıt edilir">
              <input className="input w-24" type="number" min={1} max={65535} value={settings.ssh_port} onChange={e => set('ssh_port', +e.target.value)} />
            </Field>
            <Field label="2FA Zorunluluğu" hint="Tüm kullanıcılar için iki faktörlü doğrulama (yakında)">
              <Toggle checked={settings.force_2fa} onChange={v => set('force_2fa', v)} />
            </Field>
            <Field label="IP Whitelist" hint="Virgülle ayrılmış IP'ler — yalnızca bu IP'ler girebilir (boş = hepsi)">
              <input
                className="input w-72"
                placeholder="1.2.3.4, 5.6.7.8"
                value={settings.ip_whitelist}
                onChange={e => set('ip_whitelist', e.target.value)}
              />
            </Field>
          </div>
        )}

        {/* YEDEKLEME */}
        {tab === 'yedekleme' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Archive size={15} className="text-slate-400" />
              Yedekleme Ayarları
            </h2>
            <Field label="Otomatik Yedekleme" hint="Cron ile zamanlanmış yedek al">
              <Toggle checked={settings.backup_enabled} onChange={v => set('backup_enabled', v)} />
            </Field>
            <Field label="Cron Zamanı" hint="Örn: 0 3 * * * = her gece 03:00">
              <input
                className="input w-40 font-mono"
                value={settings.backup_cron}
                onChange={e => set('backup_cron', e.target.value)}
                disabled={!settings.backup_enabled}
              />
            </Field>
            <Field label="Yedek Dizini" hint="Yedeklerin kaydedileceği dizin">
              <div className="flex gap-2">
                <input className="input w-52 font-mono" value={settings.backup_path} onChange={e => set('backup_path', e.target.value)} />
                <button onClick={testBackup} className="btn-ghost flex items-center gap-1 text-xs">
                  <RefreshCw size={12} />
                  Test
                </button>
              </div>
            </Field>
            {testMsg && (
              <p className={`text-xs mt-1 mb-2 ${testMsg.startsWith('✓') ? 'text-green-400' : 'text-red-400'}`}>{testMsg}</p>
            )}
            <Field label="Saklama Süresi (gün)" hint="Bu süreden eski yedekler otomatik silinir">
              <input className="input w-24" type="number" min={1} max={365} value={settings.backup_keep_days} onChange={e => set('backup_keep_days', +e.target.value)} />
            </Field>
            <Field label="Sıkıştırma (gzip)" hint="Yedekleri gzip ile sıkıştır">
              <Toggle checked={settings.backup_compress} onChange={v => set('backup_compress', v)} />
            </Field>
          </div>
        )}

        {/* BİLDİRİMLER */}
        {tab === 'bildirimler' && (
          <div>
            <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Bell size={15} className="text-slate-400" />
              Bildirim Ayarları
            </h2>
            <Field label="Bildirim E-postası" hint="Sistem bildirimleri bu adrese gönderilir">
              <input
                className="input w-64"
                type="email"
                placeholder="admin@example.com"
                value={settings.notify_email}
                onChange={e => set('notify_email', e.target.value)}
              />
            </Field>
            <Field label="Giriş Bildirimi" hint="Her başarılı admin girişinde mail at">
              <Toggle checked={settings.notify_on_login} onChange={v => set('notify_on_login', v)} />
            </Field>
            <Field label="Saldırı Bildirimi" hint="Fail2ban yasak tetiklendiğinde bildir">
              <Toggle checked={settings.notify_on_attack} onChange={v => set('notify_on_attack', v)} />
            </Field>
            <Field label="Servis Çöküş Bildirimi" hint="Kritik servis durduğunda bildir">
              <Toggle checked={settings.notify_on_down} onChange={v => set('notify_on_down', v)} />
            </Field>
            <div className="mt-2">
              <Field label="Webhook URL" hint="Discord/Slack/özel webhook — boş bırakılabilir">
                <input
                  className="input w-72"
                  placeholder="https://hooks.slack.com/..."
                  value={settings.webhook_url}
                  onChange={e => set('webhook_url', e.target.value)}
                />
              </Field>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
