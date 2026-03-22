import { useMetricsStore } from '../../store/metricsStore'
import { HardDrive } from 'lucide-react'
import { clsx } from 'clsx'

function formatBytes(bytes: number): string {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(1)} TB`
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`
  return `${bytes} B`
}

export function DiskUsage() {
  const snapshot = useMetricsStore((s) => s.snapshot)
  if (!snapshot) return null

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <HardDrive size={16} className="text-orange-400" />
        <h3 className="text-sm font-medium text-slate-400">Disk Kullanımı</h3>
      </div>
      <div className="space-y-3">
        {snapshot.disks.slice(0, 4).map((disk) => (
          <div key={disk.path}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-mono">{disk.path}</span>
              <span className="text-slate-400">
                {formatBytes(disk.used)} / {formatBytes(disk.total)}
              </span>
            </div>
            <div className="w-full h-1.5 bg-surface-700 rounded-full overflow-hidden">
              <div
                className={clsx(
                  'h-full rounded-full transition-all duration-700',
                  disk.used_percent > 90 ? 'bg-red-500' :
                  disk.used_percent > 70 ? 'bg-yellow-500' : 'bg-orange-400'
                )}
                style={{ width: `${disk.used_percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
