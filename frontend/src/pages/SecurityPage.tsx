import { useEffect, useState } from 'react'
import client from '../api/client'
import {
  Shield, ShieldOff, Plus, Trash2, RefreshCw, Lock, Users,
  Activity, AlertTriangle, CheckCircle, Loader2, ChevronDown
} from 'lucide-react'

interface FirewallData {
  enabled: boolean
  rules: { number: string; to: string; action: string; from: string; raw: string }[]
  raw: string
  error?: string
}

interface Fail2banData {
  installed: boolean
  jails: { name: string; status?: string }[]
  raw?: string
}

interface LoginEntry {
  id: number
  created_at: string
  email: string
  ip_address: string
  user_agent: string
  success: boolean
  reason: string
}

interface ProcessInfo {
  pid: string; user: string; cpu: string; ram: string; command: string
}

type Tab = 'firewall' | 'fail2ban' | 'logins' | 'processes'

export function SecurityPage() {
  const [tab, setTab] = useState<Tab>('firewall')
  const [fw, setFw] = useState<FirewallData | null>(null)
  const [f2b, setF2b] = useState<Fail2banData | null>(null)
  const [logins, setLogins] = useState<LoginEntry[]>([])
  const [procs, setProcs] = useState<ProcessInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [newRule, setNewRule] = useState('')
  const [addingRule, setAddingRule] = useState(false)
  const [fwToggling, setFwToggling] = useState(false)
  const [showRaw, setShowRaw] = useState(false)

  async function loadFirewall() {
    setLoading(true)
    try { const r = await client.get('/security/firewall'); setFw(r.data.data) }
    finally { setLoading(false) }
  }

  async function loadFail2ban() {
    setLoading(true)
    try { const r = await client.get('/security/fail2ban'); setF2b(r.data.data) }
    finally { setLoading(false) }
  }

  async function loadLogins() {
    setLoading(true)
    try { const r = await client.get('/security/login-logs'); setLogins(r.data.data ?? []) }
    finally { setLoading(false) }
  }

  async function loadProcesses() {
    setLoading(true)
    try { const r = await client.get('/security/processes'); setProcs(r.data.data) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (tab === 'firewall') loadFirewall()
    else if (tab === 'fail2ban') loadFail2ban()
    else if (tab === 'logins') loadLogins()
    else if (tab === 'processes') loadProcesses()
  }, [tab])

  async function toggleFirewall() {
    if (!fw) return
    setFwToggling(true)
    try {
      await client.post('/security/firewall/toggle', { enable: !fw.enabled })
      await loadFirewall()
    } finally { setFwToggling(false) }
  }

  async function addRule(e: React.FormEvent) {
    e.preventDefault()
    if (!newRule.trim()) return
    setAddingRule(true)
    try {
      await client.post('/security/firewall/rule', { rule: newRule.trim() })
      setNewRule('')
      await loadFirewall()
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Kural eklenemedi')
    } finally { setAddingRule(false) }
  }

  async function deleteRule(num: string) {
    if (!confirm(`Kural #${num} silinsin mi?`)) return
    await client.delete(`/security/firewall/rule/${num}`)
    loadFirewall()
  }

  const tabs = [
    { id: 'firewall' as Tab, label: 'Güvenlik Duvarı', icon: Shield },
    { id: 'fail2ban' as Tab, label: 'Fail2ban', icon: Lock },
    { id: 'logins' as Tab, label: 'Girişler', icon: Users },
    { id: 'processes' as Tab, label: 'Süreçler', icon: Activity },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 pt-4 border-b border-surface-700/40 flex-shrink-0 overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-t-lg transition-colors whitespace-nowrap border-b-2 -mb-px ${
              tab === t.id
                ? 'text-cyber-400 border-cyber-400 bg-cyber-500/5'
                : 'text-slate-500 border-transparent hover:text-slate-300 hover:bg-surface-700/30'
            }`}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={18} className="animate-spin text-slate-500" />
          </div>
        ) : (
          <>
            {/* ─── Firewall ─── */}
            {tab === 'firewall' && fw && (
              <div className="space-y-4 max-w-3xl mx-auto">
                {/* Status card */}
                <div className="card flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${fw.enabled ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-red-500/10 border border-red-500/30'}`}>
                    {fw.enabled ? <Shield size={22} className="text-emerald-400" /> : <ShieldOff size={22} className="text-red-400" />}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-sm font-semibold text-white">UFW Güvenlik Duvarı</h2>
                    <p className={`text-xs font-mono mt-0.5 ${fw.enabled ? 'text-emerald-400' : 'text-red-400'}`}>
                      {fw.enabled ? '// aktif — koruma açık' : '// devre dışı — koruma kapalı'}
                    </p>
                    {fw.error && <p className="text-xs text-amber-400 mt-1">{fw.error}</p>}
                  </div>
                  <button
                    onClick={toggleFirewall}
                    disabled={fwToggling || !!fw.error}
                    className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                      fw.enabled
                        ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/30'
                        : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30'
                    }`}
                  >
                    {fwToggling ? <Loader2 size={12} className="animate-spin" /> : null}
                    {fw.enabled ? 'Devre Dışı Bırak' : 'Etkinleştir'}
                  </button>
                </div>

                {/* Add rule */}
                <div className="card">
                  <h3 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-3">Kural Ekle</h3>
                  <form onSubmit={addRule} className="flex gap-2">
                    <input
                      className="input flex-1 text-xs font-mono"
                      placeholder="allow 80/tcp  veya  deny 22/tcp  veya  allow from 1.2.3.4"
                      value={newRule}
                      onChange={e => setNewRule(e.target.value)}
                    />
                    <button type="submit" disabled={addingRule} className="btn-primary text-xs py-2 flex items-center gap-1.5">
                      {addingRule ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                      Ekle
                    </button>
                  </form>
                  <p className="text-[10px] text-slate-600 font-mono mt-2">
                    Örnekler: allow 80/tcp · deny 22/tcp · allow from 192.168.1.0/24
                  </p>
                </div>

                {/* Rules list */}
                <div className="card">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-mono text-slate-500 uppercase tracking-widest">
                      Kurallar <span className="text-cyber-400">({fw.rules.length})</span>
                    </h3>
                    <button onClick={loadFirewall} className="p-1 text-slate-600 hover:text-cyber-400 rounded transition-colors">
                      <RefreshCw size={11} />
                    </button>
                  </div>

                  {fw.rules.length === 0 ? (
                    <p className="text-xs text-slate-600 font-mono py-4 text-center">// kural yok</p>
                  ) : (
                    <div className="space-y-1">
                      {fw.rules.map((rule, i) => (
                        <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-800/50 hover:bg-surface-700/30 transition-colors group">
                          <span className="text-xs text-slate-600 font-mono w-6 text-right flex-shrink-0">
                            {rule.number || (i + 1)}
                          </span>
                          <code className="text-xs text-slate-300 font-mono flex-1 truncate">{rule.raw}</code>
                          <button
                            onClick={() => deleteRule(rule.number || String(i + 1))}
                            className="p-1 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {fw.raw && (
                    <div className="mt-3">
                      <button
                        onClick={() => setShowRaw(!showRaw)}
                        className="flex items-center gap-1 text-[10px] text-slate-600 hover:text-slate-500 font-mono transition-colors"
                      >
                        <ChevronDown size={10} className={showRaw ? 'rotate-180' : ''} />
                        Ham çıktı
                      </button>
                      {showRaw && (
                        <pre className="mt-2 p-3 bg-surface-950 rounded-lg text-[10px] font-mono text-slate-500 overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto">
                          {fw.raw}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ─── Fail2ban ─── */}
            {tab === 'fail2ban' && f2b && (
              <div className="space-y-4 max-w-3xl mx-auto">
                <div className="card flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${f2b.installed ? 'bg-cyber-500/10 border border-cyber-500/30' : 'bg-surface-700 border border-surface-600'}`}>
                    <Lock size={22} className={f2b.installed ? 'text-cyber-400' : 'text-slate-600'} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">Fail2ban</h2>
                    <p className={`text-xs font-mono mt-0.5 ${f2b.installed ? 'text-cyber-400' : 'text-slate-500'}`}>
                      {f2b.installed ? `// ${f2b.jails.length} jail aktif` : '// kurulu değil'}
                    </p>
                  </div>
                  <button onClick={loadFail2ban} className="ml-auto p-2 text-slate-600 hover:text-cyber-400 rounded-lg transition-colors">
                    <RefreshCw size={13} />
                  </button>
                </div>

                {f2b.installed && f2b.jails.map(jail => (
                  <div key={jail.name} className="card">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle size={13} className="text-emerald-400" />
                      <h3 className="text-sm font-medium text-white">{jail.name}</h3>
                    </div>
                    {jail.status && (
                      <pre className="text-[11px] font-mono text-slate-400 bg-surface-900/50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {jail.status}
                      </pre>
                    )}
                  </div>
                ))}

                {f2b.installed && f2b.jails.length === 0 && (
                  <div className="card text-center py-8">
                    <AlertTriangle size={28} className="text-amber-400/50 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">Aktif jail bulunamadı</p>
                    <p className="text-xs text-slate-600 mt-1 font-mono">/etc/fail2ban/jail.local dosyasını kontrol edin</p>
                  </div>
                )}
              </div>
            )}

            {/* ─── Logins ─── */}
            {tab === 'logins' && (
              <div className="max-w-4xl mx-auto space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Panel Giriş Geçmişi</h2>
                    <p className="text-[10px] text-slate-600 font-mono mt-0.5">// son 100 giriş denemesi</p>
                  </div>
                  <button onClick={loadLogins} className="p-2 text-slate-600 hover:text-cyber-400 rounded-lg transition-colors">
                    <RefreshCw size={13} />
                  </button>
                </div>
                <div className="card overflow-x-auto">
                  <table className="w-full min-w-[600px]">
                    <thead>
                      <tr className="border-b border-surface-700/50">
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 pr-4 uppercase tracking-widest">Durum</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 pr-4 uppercase tracking-widest">E-posta</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 pr-4 uppercase tracking-widest">IP Adresi</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 pr-4 uppercase tracking-widest">Tarih</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 uppercase tracking-widest">Tarayıcı</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-700/20">
                      {logins.map((l) => (
                        <tr key={l.id} className="hover:bg-surface-700/20 transition-colors">
                          <td className="py-2 pr-4">
                            {l.success ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                <CheckCircle size={9} /> Başarılı
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">
                                <AlertTriangle size={9} /> Başarısız
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-4 text-xs text-cyber-400 font-mono">{l.email}</td>
                          <td className="py-2 pr-4 text-xs text-slate-300 font-mono">{l.ip_address}</td>
                          <td className="py-2 pr-4 text-xs text-slate-500 whitespace-nowrap">
                            {new Date(l.created_at).toLocaleString('tr-TR')}
                          </td>
                          <td className="py-2 text-xs text-slate-600 font-mono truncate max-w-[180px]" title={l.user_agent}>
                            {l.user_agent ? l.user_agent.split(' ')[0] : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {logins.length === 0 && (
                    <p className="text-xs text-slate-600 font-mono py-6 text-center">// henüz giriş kaydı yok</p>
                  )}
                </div>
              </div>
            )}

            {/* ─── Processes ─── */}
            {tab === 'processes' && (
              <div className="max-w-4xl mx-auto space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">Süreçler (CPU sıralı)</h2>
                  <button onClick={loadProcesses} className="p-2 text-slate-600 hover:text-cyber-400 rounded-lg transition-colors">
                    <RefreshCw size={13} />
                  </button>
                </div>
                <div className="card overflow-x-auto">
                  <table className="w-full min-w-[600px]">
                    <thead>
                      <tr className="border-b border-surface-700/50">
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 uppercase tracking-widest">PID</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 uppercase tracking-widest">Kullanıcı</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 uppercase tracking-widest">CPU%</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 uppercase tracking-widest">RAM%</th>
                        <th className="text-left text-[10px] font-mono text-slate-600 pb-2 uppercase tracking-widest">Komut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-700/20">
                      {procs.map((p, i) => {
                        const cpu = parseFloat(p.cpu)
                        return (
                          <tr key={i} className="hover:bg-surface-700/20 transition-colors">
                            <td className="py-1.5 text-xs text-slate-500 font-mono">{p.pid}</td>
                            <td className="py-1.5 text-xs text-cyber-400 font-mono">{p.user}</td>
                            <td className="py-1.5">
                              <span className={`text-xs font-mono ${cpu > 10 ? 'text-red-400' : cpu > 1 ? 'text-amber-400' : 'text-slate-500'}`}>
                                {p.cpu}%
                              </span>
                            </td>
                            <td className="py-1.5 text-xs text-slate-400 font-mono">{p.ram}%</td>
                            <td className="py-1.5 text-xs text-slate-300 font-mono truncate max-w-xs">{p.command}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  {procs.length === 0 && (
                    <p className="text-xs text-slate-600 font-mono py-6 text-center">// süreç bulunamadı</p>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
