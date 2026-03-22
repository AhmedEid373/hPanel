export interface DiskStat {
  path: string
  total: number
  used: number
  used_percent: number
}

export interface NetStat {
  interface: string
  bytes_sent: number
  bytes_recv: number
}

export interface MetricsSnapshot {
  cpu_percent: number
  ram_total: number
  ram_used: number
  ram_percent: number
  disks: DiskStat[]
  network: NetStat[]
  uptime: number
  timestamp: number
}

export interface WSMessage {
  type: string
  payload: MetricsSnapshot
  ts: number
}
