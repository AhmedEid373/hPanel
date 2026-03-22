package services

import (
	"fmt"
	"strings"
	"time"

	"github.com/panel/core/dto"
	"github.com/shirou/gopsutil/v3/cpu"
	"github.com/shirou/gopsutil/v3/disk"
	"github.com/shirou/gopsutil/v3/host"
	"github.com/shirou/gopsutil/v3/load"
	"github.com/shirou/gopsutil/v3/mem"
	"github.com/shirou/gopsutil/v3/net"
)

func formatBytes(b uint64) string {
	const unit = 1024
	if b < unit {
		return fmt.Sprintf("%d B", b)
	}
	div, exp := uint64(unit), 0
	for n := b / unit; n >= unit; n /= unit {
		div *= unit
		exp++
	}
	return fmt.Sprintf("%.1f %cB", float64(b)/float64(div), "KMGTPE"[exp])
}

func formatUptime(secs uint64) string {
	days := secs / 86400
	hours := (secs % 86400) / 3600
	mins := (secs % 3600) / 60
	if days > 0 {
		return fmt.Sprintf("%dg %ds %dd", days, hours, mins)
	}
	return fmt.Sprintf("%ds %dd", hours, mins)
}

func GetMetrics() dto.MetricsSnapshot {
	snap := dto.MetricsSnapshot{
		Timestamp: time.Now().Unix(),
	}

	// CPU
	if percents, err := cpu.Percent(500*time.Millisecond, false); err == nil && len(percents) > 0 {
		snap.CpuPercent = percents[0]
	}

	// RAM
	if v, err := mem.VirtualMemory(); err == nil {
		snap.RamTotal = v.Total
		snap.RamUsed = v.Used
		snap.RamPercent = v.UsedPercent
	}

	// Disks
	if partitions, err := disk.Partitions(false); err == nil {
		for _, p := range partitions {
			if usage, err := disk.Usage(p.Mountpoint); err == nil {
				snap.Disks = append(snap.Disks, dto.DiskStat{
					Path:        p.Mountpoint,
					Total:       usage.Total,
					Used:        usage.Used,
					UsedPercent: usage.UsedPercent,
				})
			}
		}
	}

	// Network
	if counters, err := net.IOCounters(true); err == nil {
		for _, c := range counters {
			if c.Name == "lo" {
				continue
			}
			snap.Network = append(snap.Network, dto.NetStat{
				Interface: c.Name,
				BytesSent: c.BytesSent,
				BytesRecv: c.BytesRecv,
			})
		}
	}

	// Uptime
	if uptime, err := host.Uptime(); err == nil {
		snap.Uptime = uptime
		snap.UptimeHuman = formatUptime(uptime)
	}

	// System info (host)
	if info, err := host.Info(); err == nil {
		snap.Hostname = info.Hostname
		snap.OS = info.Platform + " " + info.PlatformVersion
		snap.Kernel = info.KernelVersion
	}

	// CPU info
	if infos, err := cpu.Info(); err == nil && len(infos) > 0 {
		snap.CpuModel = strings.TrimSpace(infos[0].ModelName)
		snap.CpuCores = int(infos[0].Cores)
		if snap.CpuCores == 0 {
			snap.CpuCores = len(infos)
		}
	}

	// Load average
	if avg, err := load.Avg(); err == nil {
		snap.Load1 = avg.Load1
		snap.Load5 = avg.Load5
		snap.Load15 = avg.Load15
	}

	return snap
}
