package handlers

import (
	"encoding/json"
	"fmt"
	"os/exec"
	"regexp"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

func PingHost(c *fiber.Ctx) error {
	host := c.Query("host", "8.8.8.8")

	if matched, _ := regexp.MatchString(`^[a-zA-Z0-9.\-]+$`, host); !matched {
		return utils.SendError(c, fiber.StatusBadRequest, "geçersiz host")
	}

	out, err := exec.Command("ping", "-c", "4", "-W", "3", host).Output()
	raw := string(out)

	result := fiber.Map{"host": host, "raw": raw, "success": err == nil}

	re := regexp.MustCompile(`rtt min/avg/max/mdev = ([\d.]+)/([\d.]+)/([\d.]+)/([\d.]+) ms`)
	if m := re.FindStringSubmatch(raw); len(m) == 5 {
		minMs, _ := strconv.ParseFloat(m[1], 64)
		avgMs, _ := strconv.ParseFloat(m[2], 64)
		maxMs, _ := strconv.ParseFloat(m[3], 64)
		result["min_ms"] = minMs
		result["avg_ms"] = avgMs
		result["max_ms"] = maxMs
	}

	reLoss := regexp.MustCompile(`(\d+)% packet loss`)
	if m := reLoss.FindStringSubmatch(raw); len(m) == 2 {
		loss, _ := strconv.Atoi(m[1])
		result["packet_loss"] = loss
	}

	return utils.SendSuccess(c, result)
}

type speedtestJSON struct {
	Download float64 `json:"download"` // bytes/sec
	Upload   float64 `json:"upload"`   // bytes/sec
	Ping     float64 `json:"ping"`     // ms
	Server   struct {
		Name    string `json:"name"`
		Country string `json:"country"`
		Sponsor string `json:"sponsor"`
	} `json:"server"`
	Client struct {
		IP  string `json:"ip"`
		ISP string `json:"isp"`
	} `json:"client"`
}

func SpeedTest(c *fiber.Ctx) error {
	out, err := exec.Command("speedtest", "--json").Output()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError,
			fmt.Sprintf("speedtest başarısız: %v", err))
	}

	var result speedtestJSON
	if err := json.Unmarshal(out, &result); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "sonuç parse edilemedi")
	}

	// bytes/sec → Mbps
	dlMbps := result.Download / 1_000_000 * 8
	ulMbps := result.Upload / 1_000_000 * 8

	return utils.SendSuccess(c, fiber.Map{
		"download_mbps": fmt.Sprintf("%.2f", dlMbps),
		"upload_mbps":   fmt.Sprintf("%.2f", ulMbps),
		"ping_ms":       result.Ping,
		"server":        fmt.Sprintf("%s, %s (%s)", result.Server.Name, result.Server.Country, result.Server.Sponsor),
		"isp":           result.Client.ISP,
		"ip":            result.Client.IP,
	})
}
