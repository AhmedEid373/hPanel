import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { useMetricsStore } from '../../store/metricsStore'

export function CpuChart() {
  const history = useMetricsStore((s) => s.history)

  const data = history.map((h) => ({
    time: new Date(h.timestamp * 1000).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    cpu: parseFloat(h.cpu_percent.toFixed(1)),
    ram: parseFloat(h.ram_percent.toFixed(1)),
  }))

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-mono text-slate-500 uppercase tracking-widest">// CPU & RAM geçmişi</h3>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-5 h-0.5 bg-cyber-500 inline-block rounded" />CPU</span>
          <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-5 h-0.5 bg-emerald-500 inline-block rounded" />RAM</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data}>
          <defs>
            <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.15} />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#162035" />
          <XAxis
            dataKey="time"
            tick={{ fill: '#3d5a82', fontSize: 9, fontFamily: 'monospace' }}
            interval="preserveStartEnd"
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: '#3d5a82', fontSize: 9, fontFamily: 'monospace' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
            width={32}
          />
          <Tooltip
            contentStyle={{ backgroundColor: '#0d1526', border: '1px solid #1e2d45', borderRadius: 8, fontSize: 11 }}
            labelStyle={{ color: '#3d5a82', fontFamily: 'monospace' }}
            itemStyle={{ color: '#94a3b8' }}
          />
          <Line type="monotone" dataKey="cpu" name="CPU"
            stroke="#06b6d4" strokeWidth={1.5} dot={false} isAnimationActive={false}
            style={{ filter: 'drop-shadow(0 0 4px rgba(6,182,212,0.6))' }}
          />
          <Line type="monotone" dataKey="ram" name="RAM"
            stroke="#10b981" strokeWidth={1.5} dot={false} isAnimationActive={false}
            style={{ filter: 'drop-shadow(0 0 4px rgba(16,185,129,0.6))' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
