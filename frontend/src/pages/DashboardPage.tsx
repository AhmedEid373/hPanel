import { useEffect } from 'react'
import { Cpu, MemoryStick, Clock, HardDrive, WifiOff } from 'lucide-react'
import { useMetricsStore } from '../store/metricsStore'
import { getSnapshot } from '../api/dashboard'
import { MetricCard } from '../components/dashboard/MetricCard'
import { CpuChart } from '../components/dashboard/CpuChart'
import { DiskUsage } from '../components/dashboard/DiskUsage'
import { NetworkStats } from '../components/dashboard/NetworkStats'

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}g ${h}s ${m}dk`
  if (h > 0) return `${h}s ${m}dk`
  return `${m}dk`
}

function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(0)} MB`
  return `${bytes} B`
}

export function DashboardPage() {
  const { snapshot, isConnected, pushSnapshot } = useMetricsStore()

  useEffect(() => {
    getSnapshot().then(pushSnapshot).catch(console.error)
  }, [])

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-base font-bold text-slate-100 tracking-wide">SYSTEM MONITOR</h1>
          <p className="text-slate-500 text-xs font-mono mt-0.5">// canlı sunucu metrikleri</p>
        </div>
        <div className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-md border font-mono ${
          isConnected
            ? 'bg-cyber-500/8 border-cyber-600/30 text-cyber-400'
            : 'bg-red-500/8 border-red-600/30 text-red-400'
        }`}>
          {isConnected
            ? <><span className="w-1.5 h-1.5 rounded-full bg-cyber-400 animate-pulse" /> LIVE</>
            : <><WifiOff size={11} /> OFFLINE</>}
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MetricCard
          icon={Cpu}
          label="CPU"
          value="İşlemci"
          percent={snapshot?.cpu_percent ?? 0}
          color="cyan"
        />
        <MetricCard
          icon={MemoryStick}
          label="RAM"
          value={snapshot ? formatBytes(snapshot.ram_used) : '—'}
          sub={snapshot ? `toplam ${formatBytes(snapshot.ram_total)}` : ''}
          percent={snapshot?.ram_percent ?? 0}
          color="green"
        />
        <MetricCard
          icon={Clock}
          label="Uptime"
          value={snapshot ? formatUptime(snapshot.uptime) : '—'}
          sub="kesintisiz çalışma"
          color="purple"
        />
        <MetricCard
          icon={HardDrive}
          label="Disk / (ana)"
          value={snapshot?.disks?.[0] ? formatBytes(snapshot.disks[0].used) : '—'}
          sub={snapshot?.disks?.[0] ? `toplam ${formatBytes(snapshot.disks[0].total)}` : ''}
          percent={snapshot?.disks?.[0]?.used_percent ?? 0}
          color="amber"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
        <CpuChart />
        <DiskUsage />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <NetworkStats />
      </div>
    </div>
  )
}
