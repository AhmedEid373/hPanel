import { useMetricsStore } from '../../store/metricsStore'
import { Network, ArrowDown, ArrowUp } from 'lucide-react'

function formatBytes(bytes: number): string {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(2)} TB`
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`
  return `${bytes} B`
}

export function NetworkStats() {
  const snapshot = useMetricsStore((s) => s.snapshot)
  if (!snapshot) return null

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <Network size={16} className="text-cyan-400" />
        <h3 className="text-sm font-medium text-slate-400">Ağ Trafiği</h3>
      </div>
      <div className="space-y-3">
        {snapshot.network.slice(0, 3).map((net) => (
          <div key={net.interface} className="bg-surface-700 rounded-lg p-3">
            <p className="text-xs text-slate-400 font-mono mb-2">{net.interface}</p>
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5">
                <ArrowDown size={12} className="text-green-400" />
                <span className="text-xs text-slate-300">{formatBytes(net.bytes_recv)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ArrowUp size={12} className="text-blue-400" />
                <span className="text-xs text-slate-300">{formatBytes(net.bytes_sent)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
