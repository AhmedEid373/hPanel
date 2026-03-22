import type { LucideIcon } from 'lucide-react'

interface MetricCardProps {
  icon: LucideIcon
  label: string
  value: string
  sub?: string
  percent?: number
  color?: 'cyan' | 'green' | 'amber' | 'red' | 'purple'
}

const colorMap = {
  cyan:   { stroke: '#06b6d4', icon: 'text-cyber-400',  glow: 'rgba(6,182,212,0.35)'   },
  green:  { stroke: '#10b981', icon: 'text-emerald-400', glow: 'rgba(16,185,129,0.35)'  },
  amber:  { stroke: '#f59e0b', icon: 'text-amber-400',  glow: 'rgba(245,158,11,0.35)'  },
  red:    { stroke: '#ef4444', icon: 'text-red-400',    glow: 'rgba(239,68,68,0.35)'   },
  purple: { stroke: '#a855f7', icon: 'text-purple-400', glow: 'rgba(168,85,247,0.35)'  },
}

function getStrokeColor(percent: number, base: string): string {
  if (percent > 90) return '#ef4444'
  if (percent > 75) return '#f59e0b'
  return base
}

export function MetricCard({ icon: Icon, label, value, sub, percent, color = 'cyan' }: MetricCardProps) {
  const c = colorMap[color]
  const r = 18
  const circ = 2 * Math.PI * r
  const offset = percent !== undefined ? circ - (percent / 100) * circ : circ
  const activeStroke = percent !== undefined ? getStrokeColor(percent, c.stroke) : c.stroke

  return (
    <div className="card flex items-center gap-3 p-3 md:p-5 overflow-hidden">
      {/* Ring or icon */}
      {percent !== undefined ? (
        <div className="relative w-11 h-11 md:w-[52px] md:h-[52px] flex-shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r={r} fill="none" stroke="#162035" strokeWidth="3.5" />
            <circle
              cx="22" cy="22" r={r} fill="none"
              stroke={activeStroke}
              strokeWidth="3.5"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.7s ease, stroke 0.3s ease', filter: `drop-shadow(0 0 4px ${activeStroke})` }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <Icon size={13} className={c.icon} />
          </div>
        </div>
      ) : (
        <div className="w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-surface-700 border border-surface-500">
          <Icon size={16} className={c.icon} />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="text-slate-500 text-[10px] font-mono uppercase tracking-wider truncate">{label}</p>
        <p className="text-slate-100 text-sm md:text-base font-bold mt-0.5 leading-tight truncate">{value}</p>
        {sub && <p className="text-slate-600 text-[10px] mt-0.5 truncate font-mono hidden sm:block">{sub}</p>}
      </div>

      {percent !== undefined && (
        <div className="text-right flex-shrink-0">
          <p className="text-base md:text-xl font-bold font-mono" style={{ color: activeStroke, textShadow: `0 0 12px ${c.glow}` }}>
            {percent.toFixed(0)}<span className="text-xs font-normal text-slate-500">%</span>
          </p>
        </div>
      )}
    </div>
  )
}
