import { useEffect, useState } from 'react'
import { Globe, Plus, Trash2, RefreshCw, Loader2, Wifi, WifiOff } from 'lucide-react'
import client from '../api/client'

interface DnsRecord {
  line: number
  name: string
  type: string
  ttl: number
  address: string
  cname: string
  exchange: string
  preference: string
  txtdata: string
}

const TYPE_COLORS: Record<string, string> = {
  A:     'bg-blue-500/15 text-blue-400 border-blue-500/30',
  AAAA:  'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
  CNAME: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  MX:    'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  TXT:   'bg-purple-500/15 text-purple-400 border-purple-500/30',
  NS:    'bg-slate-500/15 text-slate-400 border-slate-500/30',
  SRV:   'bg-rose-500/15 text-rose-400 border-rose-500/30',
}

function recordValue(r: DnsRecord): string {
  if (r.address) return r.address
  if (r.cname) return r.cname
  if (r.exchange) return `${r.preference} ${r.exchange}`
  if (r.txtdata) return r.txtdata
  return '-'
}

function recordName(r: DnsRecord, domain: string): string {
  const n = r.name
  if (n === `${domain}.`) return '@'
  return n.replace(`.${domain}.`, '').replace(`${domain}.`, '')
}

export function DnsPage() {
  const [agentOk, setAgentOk] = useState<boolean | null>(null)
  const [domains, setDomains] = useState<string[]>([])
  const [selectedDomain, setSelectedDomain] = useState('')
  const [records, setRecords] = useState<DnsRecord[]>([])
  const [loadingRecords, setLoadingRecords] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)
  const [filterType, setFilterType] = useState('')
  const [form, setForm] = useState({ name: '', type: 'A', value: '', ttl: 300, priority: 10 })
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')

  useEffect(() => {
    client.get('/dns/status').then(() => {
      setAgentOk(true)
      return client.get('/dns/domains')
    }).then(r => {
      const list: string[] = r.data.data?.domains || []
      setDomains(list)
      if (list.length > 0) setSelectedDomain(list[0])
    }).catch(() => setAgentOk(false))
  }, [])

  useEffect(() => {
    if (!selectedDomain) return
    fetchRecords()
  }, [selectedDomain])

  async function fetchRecords() {
    setLoadingRecords(true)
    try {
      const r = await client.get(`/dns/records?domain=${selectedDomain}`)
      setRecords(r.data.data?.records || [])
    } catch {
      setRecords([])
    } finally {
      setLoadingRecords(false)
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setAdding(true)
    setAddError('')
    try {
      await client.post('/dns/records', {
        domain: selectedDomain,
        name: form.name === '@' ? selectedDomain : `${form.name}.${selectedDomain}`,
        type: form.type,
        value: form.value,
        ttl: form.ttl,
        priority: form.priority,
      })
      setShowAdd(false)
      setForm({ name: '', type: 'A', value: '', ttl: 300, priority: 10 })
      fetchRecords()
    } catch (err: any) {
      setAddError(err?.response?.data?.error || 'Eklenemedi')
    } finally {
      setAdding(false)
    }
  }

  async function handleDelete(line: number) {
    try {
      await client.delete(`/dns/records?domain=${selectedDomain}&line=${line}`)
      setDeleteConfirm(null)
      fetchRecords()
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Silinemedi')
    }
  }

  const filteredRecords = filterType
    ? records.filter(r => r.type === filterType)
    : records

  const recordTypes = [...new Set(records.map(r => r.type))].sort()

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-surface-800 border border-surface-600 flex items-center justify-center">
            <Globe size={16} className="text-slate-300" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">DNS Yönetimi</h1>
            <p className="text-xs text-slate-500">cPanel DNS kayıtları</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {agentOk === true && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
              <Wifi size={12} /> Ajan bağlı
            </span>
          )}
          {agentOk === false && (
            <span className="inline-flex items-center gap-1.5 text-xs text-red-400 font-mono">
              <WifiOff size={12} /> Ajan bağlanamadı
            </span>
          )}
        </div>
      </div>

      {agentOk === false && (
        <div className="card border-red-500/30">
          <p className="text-sm text-red-400">cPanel ajanına ulaşılamıyor. cPanel sunucusunda ajan çalışıyor mu?</p>
          <code className="text-xs text-slate-500 font-mono mt-1 block">python3 ~/hpanel-agent.py &</code>
        </div>
      )}

      {agentOk === true && (
        <>
          {/* Domain seçici */}
          <div className="card">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex-1 min-w-48">
                <label className="block text-xs font-mono text-slate-500 mb-1.5 uppercase tracking-wider">Domain</label>
                <select
                  className="input w-full"
                  value={selectedDomain}
                  onChange={e => setSelectedDomain(e.target.value)}
                >
                  {domains.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="flex-1 min-w-36">
                <label className="block text-xs font-mono text-slate-500 mb-1.5 uppercase tracking-wider">Filtre</label>
                <select className="input w-full" value={filterType} onChange={e => setFilterType(e.target.value)}>
                  <option value="">Tümü ({records.length})</option>
                  {recordTypes.map(t => (
                    <option key={t} value={t}>{t} ({records.filter(r => r.type === t).length})</option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2 pt-5">
                <button onClick={fetchRecords} className="p-2 text-slate-500 hover:text-slate-200 hover:bg-surface-700 rounded-lg transition-colors">
                  <RefreshCw size={14} />
                </button>
                <button onClick={() => { setShowAdd(true); setAddError('') }} className="btn-primary flex items-center gap-2">
                  <Plus size={14} />
                  Kayıt Ekle
                </button>
              </div>
            </div>
          </div>

          {/* Add form */}
          {showAdd && (
            <div className="card border-surface-500">
              <h3 className="text-sm font-semibold text-slate-200 mb-4">Yeni DNS Kaydı</h3>
              {addError && (
                <div className="mb-3 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">{addError}</div>
              )}
              <form onSubmit={handleAdd} className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Ad</label>
                  <input className="input w-full font-mono" placeholder="@ veya sub" required
                    value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
                  <p className="text-[10px] text-slate-600 mt-0.5">@ = root domain</p>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Tür</label>
                  <select className="input w-full" value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
                    {['A', 'AAAA', 'CNAME', 'MX', 'TXT'].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="col-span-2 md:col-span-1">
                  <label className="block text-xs text-slate-500 mb-1">
                    {form.type === 'MX' ? 'Sunucu' : form.type === 'TXT' ? 'Değer' : form.type === 'CNAME' ? 'Hedef' : 'IP Adresi'}
                  </label>
                  <input className="input w-full font-mono" required
                    placeholder={form.type === 'A' ? '141.98.115.92' : form.type === 'CNAME' ? 'example.com.' : form.type === 'MX' ? 'mail.example.com.' : ''}
                    value={form.value} onChange={e => setForm({...form, value: e.target.value})} />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">TTL</label>
                  <select className="input w-full" value={form.ttl} onChange={e => setForm({...form, ttl: Number(e.target.value)})}>
                    <option value={300}>5 dk</option>
                    <option value={3600}>1 saat</option>
                    <option value={14400}>4 saat</option>
                    <option value={86400}>1 gün</option>
                  </select>
                </div>
                {form.type === 'MX' && (
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Öncelik</label>
                    <input type="number" className="input w-full" value={form.priority}
                      onChange={e => setForm({...form, priority: Number(e.target.value)})} />
                  </div>
                )}
                <div className="col-span-2 md:col-span-4 flex gap-2 pt-1">
                  <button type="button" onClick={() => setShowAdd(false)}
                    className="btn bg-surface-700 hover:bg-surface-600 text-slate-400">İptal</button>
                  <button type="submit" disabled={adding} className="btn-primary flex items-center gap-2">
                    {adding ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    {adding ? 'Ekleniyor...' : 'Ekle'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Records table */}
          <div className="card p-0 overflow-hidden">
            {loadingRecords ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 size={20} className="animate-spin text-slate-500" />
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-slate-600 text-sm">Kayıt bulunamadı</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-600 text-xs text-slate-500 font-mono uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Ad</th>
                    <th className="text-left px-4 py-3">Tür</th>
                    <th className="text-left px-4 py-3">Değer</th>
                    <th className="text-left px-4 py-3 hidden md:table-cell">TTL</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map(r => (
                    <tr key={r.line} className="border-b border-surface-700/50 hover:bg-surface-700/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-slate-200 text-xs">
                        {recordName(r, selectedDomain)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold border ${TYPE_COLORS[r.type] || 'bg-slate-500/15 text-slate-400 border-slate-500/30'}`}>
                          {r.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400 text-xs max-w-xs truncate">
                        {recordValue(r)}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs hidden md:table-cell">{r.ttl}s</td>
                      <td className="px-4 py-3 text-right">
                        {deleteConfirm === r.line ? (
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-xs text-slate-500">Emin misin?</span>
                            <button onClick={() => handleDelete(r.line)}
                              className="text-xs text-red-400 hover:text-red-300 font-medium">Sil</button>
                            <button onClick={() => setDeleteConfirm(null)}
                              className="text-xs text-slate-500 hover:text-slate-300">İptal</button>
                          </div>
                        ) : (
                          <button onClick={() => setDeleteConfirm(r.line)}
                            className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  )
}
