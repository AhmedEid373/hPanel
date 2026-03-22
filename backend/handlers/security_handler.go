package handlers

import (
	"bufio"
	"os/exec"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

// ─── Firewall (UFW) ───────────────────────────────────────────────────────────

type FirewallRule struct {
	Number  string `json:"number"`
	To      string `json:"to"`
	Action  string `json:"action"`
	From    string `json:"from"`
	Raw     string `json:"raw"`
}

func GetFirewall(c *fiber.Ctx) error {
	out, err := exec.Command("ufw", "status", "numbered").Output()
	if err != nil {
		return utils.SendSuccess(c, fiber.Map{
			"enabled": false,
			"rules":   []FirewallRule{},
			"error":   "UFW not available or not installed",
		})
	}

	lines := strings.Split(string(out), "\n")
	enabled := strings.Contains(lines[0], "active")
	rules := []FirewallRule{}

	for _, line := range lines {
		line = strings.TrimSpace(line)
		if !strings.HasPrefix(line, "[") {
			continue
		}
		rules = append(rules, FirewallRule{Raw: line})
	}

	return utils.SendSuccess(c, fiber.Map{
		"enabled": enabled,
		"rules":   rules,
		"raw":     string(out),
	})
}

func AddFirewallRule(c *fiber.Ctx) error {
	var body struct {
		Rule string `json:"rule"` // e.g. "allow 80/tcp" or "deny 22/tcp"
	}
	if err := c.BodyParser(&body); err != nil || body.Rule == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "rule required")
	}

	// Basic validation - only allow safe characters
	for _, ch := range body.Rule {
		if !((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') ||
			(ch >= '0' && ch <= '9') || ch == '/' || ch == ' ' || ch == ':') {
			return utils.SendError(c, fiber.StatusBadRequest, "invalid rule characters")
		}
	}

	parts := strings.Fields(body.Rule)
	args := append([]string{}, parts...)
	out, err := exec.Command("ufw", args...).CombinedOutput()
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, strings.TrimSpace(string(out)))
	}
	return utils.SendSuccess(c, fiber.Map{"message": strings.TrimSpace(string(out))})
}

func DeleteFirewallRule(c *fiber.Ctx) error {
	num := c.Params("num")
	// Only digits
	for _, ch := range num {
		if ch < '0' || ch > '9' {
			return utils.SendError(c, fiber.StatusBadRequest, "invalid rule number")
		}
	}
	cmd := exec.Command("ufw", "--force", "delete", num)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, strings.TrimSpace(string(out)))
	}
	return utils.SendSuccess(c, fiber.Map{"message": "rule deleted"})
}

func FirewallEnable(c *fiber.Ctx) error {
	var body struct{ Enable bool `json:"enable"` }
	c.BodyParser(&body)
	action := "disable"
	if body.Enable {
		action = "--force enable"
	}
	out, _ := exec.Command("sh", "-c", "ufw "+action).CombinedOutput()
	return utils.SendSuccess(c, fiber.Map{"message": strings.TrimSpace(string(out))})
}

// ─── Fail2ban ─────────────────────────────────────────────────────────────────

func GetFail2ban(c *fiber.Ctx) error {
	out, err := exec.Command("fail2ban-client", "status").Output()
	if err != nil {
		return utils.SendSuccess(c, fiber.Map{
			"installed": false,
			"jails":     []string{},
		})
	}

	// Parse jail list
	jails := []map[string]interface{}{}
	lines := strings.Split(string(out), "\n")
	var jailNames []string
	for _, line := range lines {
		if strings.Contains(line, "Jail list:") {
			parts := strings.SplitN(line, ":", 2)
			if len(parts) == 2 {
				for _, j := range strings.Split(parts[1], ",") {
					name := strings.TrimSpace(j)
					if name != "" {
						jailNames = append(jailNames, name)
					}
				}
			}
		}
	}

	for _, name := range jailNames {
		jailOut, err := exec.Command("fail2ban-client", "status", name).Output()
		jail := map[string]interface{}{"name": name}
		if err == nil {
			jail["status"] = string(jailOut)
		}
		jails = append(jails, jail)
	}

	return utils.SendSuccess(c, fiber.Map{
		"installed": true,
		"jails":     jails,
		"raw":       string(out),
	})
}

// ─── Recent logins ────────────────────────────────────────────────────────────

type LoginEntry struct {
	User    string `json:"user"`
	TTY     string `json:"tty"`
	From    string `json:"from"`
	Date    string `json:"date"`
	Status  string `json:"status"`
}

func GetRecentLogins(c *fiber.Ctx) error {
	out, err := exec.Command("last", "-n", "30", "--time-format", "iso").Output()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "cannot read login history")
	}

	entries := []LoginEntry{}
	scanner := bufio.NewScanner(strings.NewReader(string(out)))
	for scanner.Scan() {
		line := scanner.Text()
		if line == "" || strings.HasPrefix(line, "wtmp") || strings.HasPrefix(line, "btmp") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 3 {
			continue
		}
		entry := LoginEntry{User: fields[0], TTY: fields[1]}
		if len(fields) > 2 {
			entry.From = fields[2]
		}
		if len(fields) > 3 {
			entry.Date = fields[3]
		}
		if len(fields) > 5 {
			entry.Status = strings.Join(fields[4:], " ")
		}
		entries = append(entries, entry)
	}

	return utils.SendSuccess(c, entries)
}

// ─── Processes ────────────────────────────────────────────────────────────────

type ProcessInfo struct {
	PID     string `json:"pid"`
	User    string `json:"user"`
	CPU     string `json:"cpu"`
	RAM     string `json:"ram"`
	Command string `json:"command"`
}

func GetProcesses(c *fiber.Ctx) error {
	out, err := exec.Command("ps", "aux", "--sort=-%cpu").Output()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "failed")
	}

	procs := []ProcessInfo{}
	scanner := bufio.NewScanner(strings.NewReader(string(out)))
	i := 0
	for scanner.Scan() {
		if i == 0 { i++; continue } // skip header
		if i > 30 { break }
		fields := strings.Fields(scanner.Text())
		if len(fields) < 11 {
			continue
		}
		procs = append(procs, ProcessInfo{
			User:    fields[0],
			PID:     fields[1],
			CPU:     fields[2],
			RAM:     fields[3],
			Command: strings.Join(fields[10:], " "),
		})
		i++
	}

	return utils.SendSuccess(c, procs)
}
