package dto

type DiskStat struct {
	Path        string  `json:"path"`
	Total       uint64  `json:"total"`
	Used        uint64  `json:"used"`
	UsedPercent float64 `json:"used_percent"`
}

type NetStat struct {
	Interface string `json:"interface"`
	BytesSent uint64 `json:"bytes_sent"`
	BytesRecv uint64 `json:"bytes_recv"`
}

type MetricsSnapshot struct {
	CpuPercent float64    `json:"cpu_percent"`
	RamTotal   uint64     `json:"ram_total"`
	RamUsed    uint64     `json:"ram_used"`
	RamPercent float64    `json:"ram_percent"`
	Disks      []DiskStat `json:"disks"`
	Network    []NetStat  `json:"network"`
	Uptime     uint64     `json:"uptime"`
	Timestamp  int64      `json:"timestamp"`

	// System info (populated in snapshot endpoint only)
	Hostname    string   `json:"hostname,omitempty"`
	OS          string   `json:"os,omitempty"`
	Kernel      string   `json:"kernel,omitempty"`
	CpuModel    string   `json:"cpu_model,omitempty"`
	CpuCores    int      `json:"cpu_cores,omitempty"`
	Load1       float64  `json:"load1,omitempty"`
	Load5       float64  `json:"load5,omitempty"`
	Load15      float64  `json:"load15,omitempty"`
	UptimeHuman string   `json:"uptime_human,omitempty"`
	CpuModels   []string `json:"cpu_models,omitempty"`
}

type WSMessage struct {
	Type    string          `json:"type"`
	Payload MetricsSnapshot `json:"payload"`
	Ts      int64           `json:"ts"`
}
