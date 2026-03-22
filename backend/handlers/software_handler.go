package handlers

import (
	"os/exec"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

var knownServices = []string{
	"nginx", "apache2", "mysql", "mariadb", "postgresql",
	"php8.3-fpm", "php8.2-fpm", "php8.1-fpm",
	"redis-server", "memcached", "mongodb",
	"postfix", "dovecot", "fail2ban",
	"ufw", "cron", "ssh",
}

type ServiceInfo struct {
	Name      string `json:"name"`
	Active    bool   `json:"active"`
	Running   bool   `json:"running"`
	Enabled   bool   `json:"enabled"`
	Status    string `json:"status"`
	Installed bool   `json:"installed"`
}

func getServiceStatus(name string) ServiceInfo {
	info := ServiceInfo{Name: name}

	// Check if installed
	_, err := exec.LookPath("systemctl")
	if err != nil {
		info.Status = "systemctl not available"
		return info
	}

	// is-active
	activeOut, _ := exec.Command("systemctl", "is-active", name).Output()
	activeStr := strings.TrimSpace(string(activeOut))
	info.Active = activeStr == "active"
	info.Running = activeStr == "active"

	// is-enabled
	enabledOut, _ := exec.Command("systemctl", "is-enabled", name).Output()
	enabledStr := strings.TrimSpace(string(enabledOut))
	info.Enabled = enabledStr == "enabled"

	// installed check
	info.Installed = activeStr != "not-found"
	info.Status = activeStr

	return info
}

func GetServices(c *fiber.Ctx) error {
	services := make([]ServiceInfo, 0, len(knownServices))
	for _, name := range knownServices {
		services = append(services, getServiceStatus(name))
	}
	return utils.SendSuccess(c, services)
}

func ServiceAction(c *fiber.Ctx) error {
	name := c.Params("name")
	action := c.Params("action")

	allowed := map[string]bool{"start": true, "stop": true, "restart": true, "reload": true}
	if !allowed[action] {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid action")
	}

	// Validate service name (only alphanumeric, dash, dot)
	for _, ch := range name {
		if !((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '.' || ch == '_') {
			return utils.SendError(c, fiber.StatusBadRequest, "invalid service name")
		}
	}

	out, err := exec.Command("systemctl", action, name).CombinedOutput()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError,
			strings.TrimSpace(string(out)))
	}

	return utils.SendSuccess(c, fiber.Map{
		"message": action + " " + name + " OK",
		"service": getServiceStatus(name),
	})
}

func GetServiceLogs(c *fiber.Ctx) error {
	name := c.Params("name")
	for _, ch := range name {
		if !((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '.' || ch == '_') {
			return utils.SendError(c, fiber.StatusBadRequest, "invalid service name")
		}
	}

	out, err := exec.Command("journalctl", "-u", name, "-n", "100", "--no-pager", "--output=short").Output()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "could not get logs")
	}
	return utils.SendSuccess(c, fiber.Map{
		"name": name,
		"logs": string(out),
	})
}
