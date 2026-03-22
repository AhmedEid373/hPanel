package handlers

import (
	"encoding/json"
	"os"
	"os/exec"
	"regexp"
	"strings"
	"sync"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

var (
	hostnameRegex = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9\-]{0,62}[a-zA-Z0-9]$`)
	timezoneRegex = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_+\-]*(/[A-Za-z0-9_+\-]+)*$`)
)

const settingsFile = "/root/panel/panel-settings.json"

type PanelSettings struct {
	// Panel
	PanelName       string `json:"panel_name"`
	PanelLang       string `json:"panel_lang"`
	SessionTimeout  int    `json:"session_timeout"`
	LoginMessage    string `json:"login_message"`
	MaintenanceMode bool   `json:"maintenance_mode"`

	// Sistem
	Hostname  string `json:"hostname"`
	Timezone  string `json:"timezone"`
	NTPServer string `json:"ntp_server"`

	// Mail
	MailHostname    string `json:"mail_hostname"`
	MailMaxSizeMB   int    `json:"mail_max_size_mb"`
	MailRateLimit   int    `json:"mail_rate_limit"`
	SpamFilterLevel string `json:"spam_filter_level"`

	// Güvenlik
	MaxLoginAttempts int    `json:"max_login_attempts"`
	LoginLockoutMin  int    `json:"login_lockout_min"`
	IPWhitelist      string `json:"ip_whitelist"`
	Force2FA         bool   `json:"force_2fa"`
	SSHPort          int    `json:"ssh_port"`

	// Yedekleme
	BackupEnabled  bool   `json:"backup_enabled"`
	BackupCron     string `json:"backup_cron"`
	BackupPath     string `json:"backup_path"`
	BackupKeepDays int    `json:"backup_keep_days"`
	BackupCompress bool   `json:"backup_compress"`

	// Bildirimler
	NotifyEmail    string `json:"notify_email"`
	NotifyOnLogin  bool   `json:"notify_on_login"`
	NotifyOnAttack bool   `json:"notify_on_attack"`
	NotifyOnDown   bool   `json:"notify_on_down"`
	WebhookURL     string `json:"webhook_url"`
}

var (
	settingsMu     sync.RWMutex
	cachedSettings *PanelSettings
)

func defaultSettings() *PanelSettings {
	h, _ := os.Hostname()
	return &PanelSettings{
		PanelName:       "hPanel",
		PanelLang:       "tr",
		SessionTimeout:  60,
		LoginMessage:    "",
		MaintenanceMode: false,
		Hostname:        h,
		Timezone:        "Europe/Istanbul",
		NTPServer:       "pool.ntp.org",
		MailHostname:    "mail.bilgicoderteam.tr",
		MailMaxSizeMB:   25,
		MailRateLimit:   100,
		SpamFilterLevel: "medium",
		MaxLoginAttempts: 5,
		LoginLockoutMin:  10,
		IPWhitelist:      "",
		Force2FA:         false,
		SSHPort:          22,
		BackupEnabled:    false,
		BackupCron:       "0 3 * * *",
		BackupPath:       "/var/backups/panel",
		BackupKeepDays:   7,
		BackupCompress:   true,
		NotifyEmail:      "",
		NotifyOnLogin:    false,
		NotifyOnAttack:   true,
		NotifyOnDown:     true,
		WebhookURL:       "",
	}
}

func loadSettings() *PanelSettings {
	settingsMu.RLock()
	if cachedSettings != nil {
		defer settingsMu.RUnlock()
		return cachedSettings
	}
	settingsMu.RUnlock()

	settingsMu.Lock()
	defer settingsMu.Unlock()
	s := defaultSettings()
	if data, err := os.ReadFile(settingsFile); err == nil {
		json.Unmarshal(data, s)
	}
	cachedSettings = s
	return s
}

func saveSettings(s *PanelSettings) error {
	data, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(settingsFile, data, 0640); err != nil {
		return err
	}
	settingsMu.Lock()
	cachedSettings = s
	settingsMu.Unlock()
	return nil
}

func GetSettings(c *fiber.Ctx) error {
	return utils.SendSuccess(c, loadSettings())
}

func UpdateSettings(c *fiber.Ctx) error {
	current := loadSettings()
	var body PanelSettings
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "Geçersiz veri")
	}
	if body.Hostname != "" && body.Hostname != current.Hostname {
		if !hostnameRegex.MatchString(body.Hostname) {
			return utils.SendError(c, fiber.StatusBadRequest, "Geçersiz hostname formatı")
		}
		exec.Command("hostnamectl", "set-hostname", body.Hostname).Run()
	}
	if body.Timezone != "" && body.Timezone != current.Timezone {
		if !timezoneRegex.MatchString(body.Timezone) || strings.Contains(body.Timezone, "..") {
			return utils.SendError(c, fiber.StatusBadRequest, "Geçersiz timezone formatı")
		}
		exec.Command("timedatectl", "set-timezone", body.Timezone).Run()
	}
	if err := saveSettings(&body); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Kaydedilemedi: "+err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "Ayarlar kaydedildi"})
}

func GetSystemInfo(c *fiber.Ctx) error {
	hostname, _ := os.Hostname()
	tz := ""
	if out, err := exec.Command("timedatectl", "show", "--property=Timezone", "--value").Output(); err == nil {
		tz = strings.TrimSpace(string(out))
	}
	kernel := ""
	if out, err := exec.Command("uname", "-r").Output(); err == nil {
		kernel = strings.TrimSpace(string(out))
	}
	osName := ""
	if data, err := os.ReadFile("/etc/os-release"); err == nil {
		for _, line := range strings.Split(string(data), "\n") {
			if strings.HasPrefix(line, "PRETTY_NAME=") {
				osName = strings.Trim(strings.TrimPrefix(line, "PRETTY_NAME="), "\"")
				break
			}
		}
	}
	cpuCount := 0
	if data, err := os.ReadFile("/proc/cpuinfo"); err == nil {
		for _, line := range strings.Split(string(data), "\n") {
			if strings.HasPrefix(line, "processor") {
				cpuCount++
			}
		}
	}
	uptime := ""
	if data, err := os.ReadFile("/proc/uptime"); err == nil {
		parts := strings.Fields(string(data))
		if len(parts) > 0 {
			uptime = parts[0]
		}
	}
	return utils.SendSuccess(c, fiber.Map{
		"hostname":  hostname,
		"timezone":  tz,
		"uptime":    uptime,
		"kernel":    kernel,
		"os":        osName,
		"cpu_count": cpuCount,
	})
}

func GetTimezones(c *fiber.Ctx) error {
	out, err := exec.Command("timedatectl", "list-timezones").Output()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Zaman dilimleri alınamadı")
	}
	zones := strings.Split(strings.TrimSpace(string(out)), "\n")
	return utils.SendSuccess(c, zones)
}

func TestBackupPath(c *fiber.Ctx) error {
	s := loadSettings()
	if err := os.MkdirAll(s.BackupPath, 0750); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Dizin oluşturulamadı: "+err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "Erişilebilir: " + s.BackupPath})
}
