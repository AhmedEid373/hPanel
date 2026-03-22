import { useEffect, useState } from 'react'
import { useMetricsStore } from '../store/metricsStore'
import client from '../api/client'
import {
  Cpu, HardDrive, MemoryStick, Network, RefreshCw,
  TrendingUp, Clock, Server, Activity, Wifi, Gauge as GaugeIcon, Loader2, CheckCircle, XCircle
} from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

interface HistPoint { i: number; cpu: number; ram: number }

interface PingResult {
  host: string; raw: string; success: boolean
  min_ms?: number; avg_ms?: number; max_ms?: number; packet_loss?: number
}

interface SpeedResult {
  download_mbps: string; upload_mbps: string
  ping_ms: number; server: string; isp: string; ip: string
}

interface SysInfo {
  hostname: string; uptime_human: string; os: string; kernel: string
  cpu_model: string; cpu_cores: number
  load1: number; load5: number; load15: number
  disks: { path: string; total: number; used: number; used_percent: number }[]
  network: { interface: string; bytes_sent: number; bytes_recv: number }[]
}

function formatBytes(b: number) {
  if (b === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(b) / Math.log(k))
  return `${(b / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

function Gauge({ value, label, color }: { value: number; label: string; color: string }) {
  const r = 30
  const circ = 2 * Math.PI * r
  const dash = Math.min(value / 100, 1) * circ

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-20 h-20">
        <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
          <circle cx="40" cy="40" r={r} fill="none" stroke="#1e293b" strokeWidth="6" />
          <circle
            cx="40" cy="40" r={r} fill="none"
            stroke={color} strokeWidth="6"
            strokeDasharray={`${dash} ${circ - dash}`}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 4px ${color})`, transition: 'stroke-dasharray 0.5s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold text-white">{value.toFixed(0)}%</span>
        </div>
      </div>
      <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">{label}</span>
    </div>
  )
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface-800 border border-surface-600/50 rounded-lg px-3 py-2 text-xs font-mono">
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color }}>{p.name}: {p.value.toFixed(1)}%</div>
      ))}
    </div>
  )
}

export function StatsPage() {
  const snapshot = useMetricsStore(s => s.snapshot)
  const [history, setHistory] = useState<HistPoint[]>([])
  const [sysInfo, setSysInfo] = useState<SysInfo | null>(null)
  const [loadingInfo, setLoadingInfo] = useState(true)

  const [pingHost, setPingHost] = useState('8.8.8.8')
  const [pingResult, setPingResult] = useState<PingResult | null>(null)
  const [pinging, setPinging] = useState(false)

  const [speedResult, setSpeedResult] = useState<SpeedResult | null>(null)
  const [speeding, setSpeeding] = useState(false)

  async function runPing() {
    setPinging(true)
    setPingResult(null)
    try {
      const r = await client.get('/stats/ping', { params: { host: pingHost } })
      setPingResult(r.data.data)
    } finally { setPinging(false) }
  }

  async function runSpeedTest() {
    setSpeeding(true)
    setSpeedResult(null)
    try {
      const r = await client.get('/stats/speedtest')
      setSpeedResult(r.data.data)
    } finally { setSpeeding(false) }
  }

  useEffect(() => {
    if (!snapshot) return
    setHistory(prev => {
      const next = [...prev, { i: prev.length, cpu: snapshot.cpu_percent, ram: snapshot.ram_percent }]
      return next.slice(-60)
    })
  }, [snapshot])

  async function loadSysInfo() {
    setLoadingInfo(true)
    try {
      const r = await client.get('/dashboard/snapshot')
      const d = r.data.data
      setSysInfo({
        hostname: d.hostname || '—',
        uptime_human: d.uptime_human || '—',
        os: d.os || '—',
        kernel: d.kernel || '—',
        cpu_model: d.cpu_model || '—',
        cpu_cores: d.cpu_cores || 0,
        load1: d.load1 ?? 0,
        load5: d.load5 ?? 0,
        load15: d.load15 ?? 0,
        disks: d.disks || [],
        network: d.network || [],
      })
    } finally { setLoadingInfo(false) }
  }

  useEffect(() => { loadSysInfo() }, [])

  const cpu = snapshot?.cpu_percent ?? 0
  const ram = snapshot?.ram_percent ?? 0
  const ramUsed = formatBytes(snapshot?.ram_used ?? 0)
  const ramTotal = formatBytes(snapshot?.ram_total ?? 0)
  const primaryDisk = sysInfo?.disks?.[0]
  const diskPercent = primaryDisk?.used_percent ?? 0

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-white">İstatistikler</h1>
          <p className="text-xs text-slate-500 font-mono mt-0.5">// gerçek zamanlı sistem metrikleri</p>
        </div>
        <button onClick={loadSysInfo} className="p-2 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Gauges */}
      <div className="card">
        <div className="flex items-center justify-around flex-wrap gap-4 py-2">
          <Gauge value={cpu} label="CPU" color="#06b6d4" />
          <Gauge value={ram} label="RAM" color="#8b5cf6" />
          <Gauge value={diskPercent} label="Disk" color="#f59e0b" />
          <div className="text-center">
            <div className="text-2xl font-bold text-white tabular-nums">
              {cpu.toFixed(1)}<span className="text-xs text-slate-500">%</span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 uppercase mt-1">CPU Anlık</div>
            <div className="text-xs text-slate-400 mt-2 font-mono">{ramUsed} / {ramTotal}</div>
            <div className="text-[10px] font-mono text-slate-600 mt-0.5">RAM Kullanım</div>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp size={13} className="text-cyber-400" />
          <h2 className="text-xs font-mono text-slate-400 uppercase tracking-widest">
            CPU / RAM Geçmiş ({history.length} nokta)
          </h2>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={history} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="i" hide />
            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="cpu" stroke="#06b6d4" strokeWidth={1.5} fill="url(#cpuGrad)" name="CPU" dot={false} isAnimationActive={false} />
            <Area type="monotone" dataKey="ram" stroke="#8b5cf6" strokeWidth={1.5} fill="url(#ramGrad)" name="RAM" dot={false} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <div className="w-3 h-0.5 rounded bg-cyber-400" />CPU
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <div className="w-3 h-0.5 rounded bg-violet-400" />RAM
          </div>
        </div>
      </div>

      {/* System Info + Disk */}
      {sysInfo && !loadingInfo && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <Server size={13} className="text-cyber-400" />
              <h2 className="text-xs font-mono text-slate-400 uppercase tracking-widest">Sistem Bilgisi</h2>
            </div>
            {[
              { icon: Server, label: 'Hostname', value: sysInfo.hostname },
              { icon: Clock, label: 'Uptime', value: sysInfo.uptime_human },
              { icon: Activity, label: 'OS', value: sysInfo.os },
              { icon: Activity, label: 'Kernel', value: sysInfo.kernel },
              { icon: Cpu, label: 'CPU', value: sysInfo.cpu_model },
              { icon: Cpu, label: 'Çekirdek', value: `${sysInfo.cpu_cores} core` },
              { icon: TrendingUp, label: 'Load Avg', value: `${sysInfo.load1.toFixed(2)} / ${sysInfo.load5.toFixed(2)} / ${sysInfo.load15.toFixed(2)}` },
            ].map(row => (
              <div key={row.label} className="flex items-start gap-2">
                <row.icon size={11} className="text-slate-600 mt-0.5 flex-shrink-0" />
                <span className="text-[10px] text-slate-600 font-mono w-20 flex-shrink-0">{row.label}</span>
                <span className="text-xs text-slate-300 truncate">{row.value}</span>
              </div>
            ))}
          </div>

          <div className="card space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <HardDrive size={13} className="text-amber-400" />
              <h2 className="text-xs font-mono text-slate-400 uppercase tracking-widest">Depolama</h2>
            </div>
            {sysInfo.disks.slice(0, 5).map(d => (
              <div key={d.path} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-300 font-mono">{d.path}</span>
                  <span className="text-xs text-slate-500 font-mono">
                    {formatBytes(d.used)} / {formatBytes(d.total)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${d.used_percent > 85 ? 'bg-red-400' : 'bg-amber-400/70'}`}
                    style={{ width: `${d.used_percent}%` }}
                  />
                </div>
                <div className="text-right">
                  <span className={`text-[10px] font-mono ${d.used_percent > 85 ? 'text-red-400' : 'text-slate-500'}`}>
                    {d.used_percent.toFixed(1)}% kullanıldı
                  </span>
                </div>
              </div>
            ))}

            {sysInfo.network.length > 0 && (
              <div className="border-t border-surface-700/40 pt-3 space-y-2">
                <div className="flex items-center gap-2 mb-1">
                  <Network size={11} className="text-cyber-400" />
                  <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Ağ Arayüzleri</span>
                </div>
                {sysInfo.network.map(n => (
                  <div key={n.interface} className="flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-mono">{n.interface}</span>
                    <div className="text-right">
                      <div className="text-[10px] text-emerald-400 font-mono">↓ {formatBytes(n.bytes_recv)}</div>
                      <div className="text-[10px] text-cyber-400 font-mono">↑ {formatBytes(n.bytes_sent)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ping + Speed Test */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Ping */}
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <Wifi size={13} className="text-cyber-400" />
            <h2 className="text-xs font-mono text-slate-400 uppercase tracking-widest">Ping Testi</h2>
          </div>
          <div className="flex gap-2">
            <input
              className="input flex-1 text-xs font-mono"
              value={pingHost}
              onChange={e => setPingHost(e.target.value)}
              placeholder="8.8.8.8 veya google.com"
              onKeyDown={e => e.key === 'Enter' && runPing()}
            />
            <button
              onClick={runPing}
              disabled={pinging}
              className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5 whitespace-nowrap"
            >
              {pinging ? <Loader2 size={11} className="animate-spin" /> : <Wifi size={11} />}
              Ping At
            </button>
          </div>

          {pinging && (
            <div className="text-xs font-mono text-slate-500 flex items-center gap-2">
              <Loader2 size={11} className="animate-spin text-cyber-400" />
              ping gönderiliyor...
            </div>
          )}

          {pingResult && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                {pingResult.success
                  ? <CheckCircle size={12} className="text-emerald-400" />
                  : <XCircle size={12} className="text-red-400" />}
                <span className="text-xs font-mono text-slate-300">{pingResult.host}</span>
                {pingResult.packet_loss !== undefined && (
                  <span className={`text-[10px] font-mono ml-auto ${pingResult.packet_loss > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {pingResult.packet_loss}% kayıp
                  </span>
                )}
              </div>
              {pingResult.avg_ms !== undefined && (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Min', value: `${pingResult.min_ms?.toFixed(1)} ms` },
                    { label: 'Ort', value: `${pingResult.avg_ms?.toFixed(1)} ms` },
                    { label: 'Max', value: `${pingResult.max_ms?.toFixed(1)} ms` },
                  ].map(item => (
                    <div key={item.label} className="bg-surface-800/60 rounded-lg p-2 text-center">
                      <div className="text-sm font-bold text-cyber-400 font-mono">{item.value}</div>
                      <div className="text-[9px] font-mono text-slate-600 mt-0.5">{item.label}</div>
                    </div>
                  ))}
                </div>
              )}
              {!pingResult.success && (
                <p className="text-xs text-red-400 font-mono">// host ulaşılamıyor</p>
              )}
            </div>
          )}
        </div>

        {/* Speed Test */}
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <GaugeIcon size={13} className="text-violet-400" />
            <h2 className="text-xs font-mono text-slate-400 uppercase tracking-widest">İndirme Hız Testi</h2>
          </div>
          <p className="text-[10px] text-slate-600 font-mono">// 10MB dosya indirerek hız ölçer (~30sn)</p>
          <button
            onClick={runSpeedTest}
            disabled={speeding}
            className="w-full btn-primary text-xs py-2.5 flex items-center justify-center gap-2"
          >
            {speeding
              ? <><Loader2 size={12} className="animate-spin" /> Test yapılıyor, lütfen bekleyin...</>
              : <><GaugeIcon size={12} /> Hız Testini Başlat</>}
          </button>

          {speeding && (
            <div className="h-1.5 rounded-full bg-surface-700 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyber-400 animate-pulse" style={{ width: '100%' }} />
            </div>
          )}

          {speedResult && !speeding && (
            <div className="space-y-3">
              <div className="flex items-end gap-2 justify-center py-2">
                <span className="text-4xl font-black text-white tabular-nums">{speedResult.download_mbps}</span>
                <span className="text-sm font-mono text-slate-400 mb-1">Mbps ↓</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-surface-800/60 rounded-lg p-2 text-center">
                  <div className="text-sm font-bold text-cyber-400 font-mono">{speedResult.ping_ms.toFixed(1)} ms</div>
                  <div className="text-[9px] font-mono text-slate-600 mt-0.5">Ping</div>
                </div>
                <div className="bg-surface-800/60 rounded-lg p-2 text-center">
                  <div className="text-sm font-bold text-emerald-400 font-mono">{speedResult.download_mbps}</div>
                  <div className="text-[9px] font-mono text-slate-600 mt-0.5">↓ Mbps</div>
                </div>
                <div className="bg-surface-800/60 rounded-lg p-2 text-center">
                  <div className="text-sm font-bold text-violet-400 font-mono">{speedResult.upload_mbps}</div>
                  <div className="text-[9px] font-mono text-slate-600 mt-0.5">↑ Mbps</div>
                </div>
              </div>
              <div className="text-[9px] text-slate-600 font-mono space-y-0.5">
                <p className="truncate">📡 {speedResult.server}</p>
                <p>🌐 {speedResult.isp} — {speedResult.ip}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RAM details */}
      <div className="card">
        <div className="flex items-center gap-2 mb-3">
          <MemoryStick size={13} className="text-violet-400" />
          <h2 className="text-xs font-mono text-slate-400 uppercase tracking-widest">Bellek</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Toplam', value: formatBytes(snapshot?.ram_total ?? 0), color: 'text-slate-300' },
            { label: 'Kullanılan', value: formatBytes(snapshot?.ram_used ?? 0), color: 'text-violet-400' },
            { label: 'Kullanım %', value: `${(snapshot?.ram_percent ?? 0).toFixed(1)}%`, color: 'text-violet-400' },
          ].map(item => (
            <div key={item.label} className="bg-surface-800/50 rounded-lg p-3 text-center">
              <div className={`text-sm font-bold ${item.color}`}>{item.value}</div>
              <div className="text-[10px] font-mono text-slate-600 mt-1">{item.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 h-2 rounded-full bg-surface-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-violet-400 transition-all duration-500"
            style={{ width: `${snapshot?.ram_percent ?? 0}%`, filter: 'drop-shadow(0 0 4px #8b5cf6)' }}
          />
        </div>
      </div>
    </div>
  )
}
