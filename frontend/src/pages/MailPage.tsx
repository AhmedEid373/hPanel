import { useEffect, useState } from 'react'
import type { MailDomain, MailAccount, MailForwarder } from '../types/mail'
import {
  getMailDomains, createMailDomain, deleteMailDomain,
  createMailAccount, updateMailAccount, deleteMailAccount,
  createMailForwarder, deleteMailForwarder,
} from '../api/mail'
import {
  Mail, Plus, Trash2, Edit2, Globe, Users, ArrowRight,
  ChevronDown, ChevronRight, Copy, CheckCircle, Eye, EyeOff
} from 'lucide-react'

// ─── helpers ─────────────────────────────────────────────────────────────────

function copyText(text: string, setCopied: (v: string) => void) {
  navigator.clipboard.writeText(text)
  setCopied(text)
  setTimeout(() => setCopied(''), 2000)
}

// ─── DNS records info modal ───────────────────────────────────────────────────

function DnsGuide({ domain, onClose }: { domain: string; onClose: () => void }) {
  const [copied, setCopied] = useState('')
  const serverIp = window.location.hostname

  const records = [
    { type: 'A',   name: `mail.${domain}`,   value: serverIp,                  desc: 'Mail sunucu adresi' },
    { type: 'MX',  name: domain,             value: `mail.${domain}`,           desc: 'Mail alımı (öncelik: 10)' },
    { type: 'TXT', name: domain,             value: `v=spf1 ip4:${serverIp} ~all`, desc: 'SPF — spam koruması' },
    { type: 'TXT', name: `_dmarc.${domain}`, value: `v=DMARC1; p=none; rua=mailto:postmaster@${domain}`, desc: 'DMARC politikası' },
  ]

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4">
      <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-100">DNS Ayarları</h2>
            <p className="text-xs text-slate-500 font-mono mt-0.5">// {domain} için eklenecek kayıtlar</p>
          </div>
          <button onClick={onClose} className="btn-ghost text-xs">Kapat</button>
        </div>

        <div className="space-y-3">
          {records.map((r) => (
            <div key={r.type + r.name} className="bg-surface-700 border border-surface-500 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className={`badge text-[10px] font-mono ${
                    r.type === 'MX' ? 'bg-cyber-500/15 text-cyber-400' :
                    r.type === 'A'  ? 'bg-emerald-500/15 text-emerald-400' :
                    'bg-purple-500/15 text-purple-400'
                  }`}>{r.type}</span>
                  <span className="text-xs text-slate-400">{r.desc}</span>
                </div>
                <button
                  onClick={() => copyText(r.value, setCopied)}
                  className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors"
                >
                  {copied === r.value ? <CheckCircle size={13} className="text-emerald-400" /> : <Copy size={13} />}
                </button>
              </div>
              <div className="space-y-1">
                <div className="flex gap-2 text-xs">
                  <span className="text-slate-600 w-12 flex-shrink-0">İsim:</span>
                  <code className="text-slate-300 font-mono break-all">{r.name}</code>
                </div>
                <div className="flex gap-2 text-xs">
                  <span className="text-slate-600 w-12 flex-shrink-0">Değer:</span>
                  <code className="text-cyber-400 font-mono break-all">{r.value}</code>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 bg-amber-500/8 border border-amber-500/20 rounded-xl p-4">
          <p className="text-xs text-amber-400 font-mono">// PTR (Reverse DNS) kaydını VDS sağlayıcı panelinizden ayarlayın</p>
          <p className="text-xs text-slate-500 mt-1">mail.{domain} → {serverIp} olarak tanımlayın, aksi halde mailler spam'e düşebilir.</p>
        </div>
      </div>
    </div>
  )
}

// ─── Account form modal ───────────────────────────────────────────────────────

function AccountModal({
  domain, account, onClose, onSave
}: {
  domain: MailDomain
  account?: MailAccount
  onClose: () => void
  onSave: () => void
}) {
  const [username, setUsername] = useState(account?.username ?? '')
  const [password, setPassword] = useState('')
  const [quota, setQuota] = useState(account?.quota_mb ?? 500)
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (account) {
        await updateMailAccount(domain.id, account.id, {
          ...(password ? { password } : {}),
          quota_mb: quota,
        })
      } else {
        await createMailAccount(domain.id, { username, password, quota_mb: quota })
      }
      onSave()
      onClose()
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Hata')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 px-4">
      <div className="card w-full max-w-sm">
        <h2 className="text-sm font-bold text-slate-100 mb-4">
          {account ? 'Hesap Düzenle' : 'Yeni Hesap'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1 font-mono uppercase">Kullanıcı Adı</label>
            <div className="flex items-center gap-2">
              <input
                className="input flex-1"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="info, admin, noreply..."
                disabled={!!account}
                required={!account}
              />
              <span className="text-slate-500 text-xs font-mono flex-shrink-0">@{domain.domain}</span>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1 font-mono uppercase">
              {account ? 'Yeni Şifre (boş bırakılabilir)' : 'Şifre'}
            </label>
            <div className="relative">
              <input
                className="input pr-9"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required={!account}
                minLength={6}
              />
              <button type="button" onClick={() => setShowPw(v => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-400">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1 font-mono uppercase">Kota (MB)</label>
            <input className="input" type="number" min={50} max={10240} value={quota}
              onChange={e => setQuota(Number(e.target.value))} />
            <p className="text-[10px] text-slate-600 mt-1 font-mono">
              {quota >= 1024 ? `${(quota/1024).toFixed(1)} GB` : `${quota} MB`}
            </p>
          </div>
          {error && <p className="text-red-400 text-xs font-mono">{error}</p>}
          <div className="flex gap-2 mt-2">
            <button type="button" onClick={onClose} className="btn-ghost flex-1 text-xs">İptal</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 text-xs">
              {loading ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Domain card ──────────────────────────────────────────────────────────────

function DomainCard({
  domain, onRefresh
}: {
  domain: MailDomain
  onRefresh: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [tab, setTab] = useState<'accounts' | 'forwarders'>('accounts')
  const [showDns, setShowDns] = useState(false)
  const [showAccountModal, setShowAccountModal] = useState(false)
  const [editAccount, setEditAccount] = useState<MailAccount | undefined>()
  const [fwdSource, setFwdSource] = useState('')
  const [fwdDest, setFwdDest] = useState('')
  const [fwdError, setFwdError] = useState('')

  async function handleDeleteDomain() {
    if (!confirm(`"${domain.domain}" domainini ve tüm hesaplarını silmek istiyor musunuz?`)) return
    await deleteMailDomain(domain.id)
    onRefresh()
  }

  async function handleDeleteAccount(a: MailAccount) {
    if (!confirm(`${a.email} hesabını silmek istiyor musunuz?`)) return
    await deleteMailAccount(domain.id, a.id)
    onRefresh()
  }

  async function handleDeleteForwarder(f: MailForwarder) {
    await deleteMailForwarder(domain.id, f.id)
    onRefresh()
  }

  async function handleAddForwarder(e: React.FormEvent) {
    e.preventDefault()
    setFwdError('')
    try {
      await createMailForwarder(domain.id, { source: fwdSource, destination: fwdDest })
      setFwdSource('')
      setFwdDest('')
      onRefresh()
    } catch (err: any) {
      setFwdError(err?.response?.data?.error || 'Hata')
    }
  }

  return (
    <>
      {showDns && <DnsGuide domain={domain.domain} onClose={() => setShowDns(false)} />}
      {(showAccountModal || editAccount) && (
        <AccountModal
          domain={domain}
          account={editAccount}
          onClose={() => { setShowAccountModal(false); setEditAccount(undefined) }}
          onSave={onRefresh}
        />
      )}

      <div className="card p-0 overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center gap-3 px-4 py-3.5 cursor-pointer hover:bg-surface-700/30 transition-colors"
          onClick={() => setExpanded(v => !v)}
        >
          <div className="w-8 h-8 rounded-lg bg-cyber-500/10 border border-cyber-600/20 flex items-center justify-center flex-shrink-0">
            <Globe size={15} className="text-cyber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-200 font-mono">{domain.domain}</p>
            <p className="text-xs text-slate-600">
              {domain.account_count} hesap · {domain.forwarders?.length ?? 0} yönlendirme
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={e => { e.stopPropagation(); setShowDns(true) }}
              className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 px-2.5 py-1.5 rounded-lg transition-colors"
            >
              DNS Rehberi
            </button>
            <button
              onClick={e => { e.stopPropagation(); handleDeleteDomain() }}
              className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <Trash2 size={13} />
            </button>
            {expanded
              ? <ChevronDown size={16} className="text-slate-500" />
              : <ChevronRight size={16} className="text-slate-500" />}
          </div>
        </div>

        {/* Expanded content */}
        {expanded && (
          <div className="border-t border-surface-700/50">
            {/* Tabs */}
            <div className="flex border-b border-surface-700/50">
              {(['accounts', 'forwarders'] as const).map(t => (
                <button key={t} onClick={() => setTab(t)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-mono transition-colors ${
                    tab === t
                      ? 'text-cyber-400 border-b-2 border-cyber-500 -mb-px'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}>
                  {t === 'accounts' ? <><Users size={12} />Hesaplar ({domain.accounts?.length ?? 0})</> : <><ArrowRight size={12} />Yönlendirmeler ({domain.forwarders?.length ?? 0})</>}
                </button>
              ))}
            </div>

            {/* Accounts tab */}
            {tab === 'accounts' && (
              <div className="p-4">
                <div className="space-y-2 mb-3">
                  {domain.accounts?.length === 0 && (
                    <p className="text-xs text-slate-600 font-mono text-center py-4">// henüz hesap yok</p>
                  )}
                  {domain.accounts?.map(a => (
                    <div key={a.id} className="flex items-center gap-3 bg-surface-700/50 border border-surface-600/30 rounded-lg px-3 py-2.5">
                      <div className="w-7 h-7 rounded-full border border-cyber-600/30 bg-surface-700 flex items-center justify-center text-cyber-400 text-xs font-bold flex-shrink-0">
                        {a.username[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-200 font-mono font-medium">{a.email}</p>
                        <p className="text-[10px] text-slate-600">
                          {a.quota_mb >= 1024 ? `${(a.quota_mb/1024).toFixed(1)} GB` : `${a.quota_mb} MB`} kota
                          {' · '}<span className={a.is_active ? 'text-emerald-500' : 'text-red-500'}>{a.is_active ? 'aktif' : 'pasif'}</span>
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => setEditAccount(a)}
                          className="p-1.5 text-slate-600 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
                          <Edit2 size={12} />
                        </button>
                        <button onClick={() => handleDeleteAccount(a)}
                          className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={() => setShowAccountModal(true)} className="btn-primary text-xs flex items-center gap-1.5">
                  <Plus size={13} /> Hesap Ekle
                </button>
              </div>
            )}

            {/* Forwarders tab */}
            {tab === 'forwarders' && (
              <div className="p-4">
                <div className="space-y-2 mb-3">
                  {domain.forwarders?.length === 0 && (
                    <p className="text-xs text-slate-600 font-mono text-center py-4">// henüz yönlendirme yok</p>
                  )}
                  {domain.forwarders?.map(f => (
                    <div key={f.id} className="flex items-center gap-2 bg-surface-700/50 border border-surface-600/30 rounded-lg px-3 py-2.5">
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <code className="text-xs text-cyber-400 font-mono truncate">{f.source}</code>
                        <ArrowRight size={11} className="text-slate-600 flex-shrink-0" />
                        <code className="text-xs text-slate-400 font-mono truncate">{f.destination}</code>
                      </div>
                      <button onClick={() => handleDeleteForwarder(f)}
                        className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors flex-shrink-0">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddForwarder} className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] text-slate-600 font-mono mb-1">KAYNAK</p>
                      <div className="flex gap-1.5 items-center">
                        <input className="input text-xs flex-1" placeholder="info" value={fwdSource}
                          onChange={e => setFwdSource(e.target.value)} required />
                        <span className="text-slate-600 text-xs font-mono flex-shrink-0">@{domain.domain}</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-600 font-mono mb-1">HEDEf</p>
                      <input className="input text-xs" type="email" placeholder="hedef@gmail.com"
                        value={fwdDest} onChange={e => setFwdDest(e.target.value)} required />
                    </div>
                  </div>
                  {fwdError && <p className="text-red-400 text-xs">{fwdError}</p>}
                  <button type="submit" className="btn-primary text-xs flex items-center gap-1.5">
                    <Plus size={13} /> Yönlendirme Ekle
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function MailPage() {
  const [domains, setDomains] = useState<MailDomain[]>([])
  const [loading, setLoading] = useState(true)
  const [newDomain, setNewDomain] = useState('')
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState(false)

  async function load() {
    try {
      const data = await getMailDomains()
      setDomains(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleAddDomain(e: React.FormEvent) {
    e.preventDefault()
    setAddError('')
    setAdding(true)
    try {
      await createMailDomain(newDomain.trim())
      setNewDomain('')
      load()
    } catch (err: any) {
      setAddError(err?.response?.data?.error || 'Hata oluştu')
    } finally {
      setAdding(false)
    }
  }

  const totalAccounts = domains.reduce((s, d) => s + d.account_count, 0)

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-xl bg-cyber-500/10 border border-cyber-600/20 flex items-center justify-center">
          <Mail size={17} className="text-cyber-400" />
        </div>
        <div>
          <h1 className="text-base font-bold text-slate-100 tracking-wide">E-POSTA YÖNETİMİ</h1>
          <p className="text-xs text-slate-500 font-mono">// {domains.length} domain · {totalAccounts} hesap</p>
        </div>
      </div>

      {/* Add domain */}
      <div className="card mb-4">
        <p className="text-xs text-slate-500 font-mono uppercase tracking-widest mb-3">// yeni domain ekle</p>
        <form onSubmit={handleAddDomain} className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="ornek.com"
            value={newDomain}
            onChange={e => setNewDomain(e.target.value)}
            required
          />
          <button type="submit" disabled={adding} className="btn-primary flex items-center gap-1.5 flex-shrink-0">
            <Plus size={14} />
            <span className="hidden sm:inline">Ekle</span>
          </button>
        </form>
        {addError && <p className="text-red-400 text-xs font-mono mt-2">{addError}</p>}
      </div>

      {/* Domain list */}
      {loading ? (
        <div className="card text-center text-slate-500 text-sm py-10">Yükleniyor...</div>
      ) : domains.length === 0 ? (
        <div className="card text-center py-12">
          <Mail size={32} className="text-surface-500 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Henüz domain eklenmemiş</p>
          <p className="text-slate-600 text-xs mt-1 font-mono">// domain ekleyerek başlayın</p>
        </div>
      ) : (
        <div className="space-y-2">
          {domains.map(d => (
            <DomainCard key={d.id} domain={d} onRefresh={load} />
          ))}
        </div>
      )}
    </div>
  )
}
