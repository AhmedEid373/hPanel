package handlers

import (
	"bufio"
	"fmt"
	"os"
	"os/exec"
	"sync"

	wscontrib "github.com/gofiber/contrib/websocket"
	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

type pteroState struct {
	mu       sync.RWMutex
	status   string // idle, installing, done, failed
	lines    []string
	panelURL string
	subs     map[string]chan string
}

var ptero = &pteroState{
	status: "idle",
	subs:   make(map[string]chan string),
}

func pteroSubscribe() (string, chan string) {
	ch := make(chan string, 512)
	id := fmt.Sprintf("%d", len(ptero.subs)+1)
	ptero.mu.Lock()
	ptero.subs[id] = ch
	ptero.mu.Unlock()
	return id, ch
}

func pteroUnsubscribe(id string) {
	ptero.mu.Lock()
	if ch, ok := ptero.subs[id]; ok {
		close(ch)
		delete(ptero.subs, id)
	}
	ptero.mu.Unlock()
}

func pteroBroadcast(line string) {
	ptero.mu.Lock()
	ptero.lines = append(ptero.lines, line)
	if len(ptero.lines) > 2000 {
		ptero.lines = ptero.lines[len(ptero.lines)-2000:]
	}
	for _, ch := range ptero.subs {
		select {
		case ch <- line:
		default:
		}
	}
	ptero.mu.Unlock()
}

func PteroStatus(c *fiber.Ctx) error {
	ptero.mu.RLock()
	defer ptero.mu.RUnlock()
	return utils.SendSuccess(c, fiber.Map{
		"status":    ptero.status,
		"panel_url": ptero.panelURL,
	})
}

func PteroReset(c *fiber.Ctx) error {
	ptero.mu.Lock()
	ptero.status = "idle"
	ptero.lines = []string{}
	ptero.panelURL = ""
	ptero.mu.Unlock()
	return utils.SendSuccess(c, fiber.Map{"message": "sıfırlandı"})
}

func PteroInstall(c *fiber.Ctx) error {
	var req struct {
		FQDN          string `json:"fqdn"`
		Email         string `json:"email"`
		UserEmail     string `json:"user_email"`
		UserUsername  string `json:"user_username"`
		UserFirstname string `json:"user_firstname"`
		UserLastname  string `json:"user_lastname"`
		UserPassword  string `json:"user_password"`
		AssumeSSL     bool   `json:"assume_ssl"`
	}
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid body")
	}
	if req.FQDN == "" || req.Email == "" || req.UserEmail == "" ||
		req.UserUsername == "" || req.UserPassword == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "tüm alanlar zorunlu")
	}

	ptero.mu.Lock()
	if ptero.status == "installing" {
		ptero.mu.Unlock()
		return utils.SendError(c, fiber.StatusConflict, "kurulum zaten çalışıyor")
	}
	ptero.status = "installing"
	ptero.lines = []string{}
	ptero.panelURL = ""
	ptero.mu.Unlock()

	assumeSSL := "false"
	if req.AssumeSSL {
		assumeSSL = "true"
	}
	schemeSSL := "http"
	if req.AssumeSSL {
		schemeSSL = "https"
	}

	go func() {
		// echo "0" → panel only; "Y" → confirm
		script := `echo "0" | bash <(curl -sSL https://pterodactyl-installer.se)`
		cmd := exec.Command("bash", "-c", script)
		cmd.Env = append(os.Environ(),
			"DEBIAN_FRONTEND=noninteractive",
			"FQDN="+req.FQDN,
			"email="+req.Email,
			"user_email="+req.UserEmail,
			"user_username="+req.UserUsername,
			"user_firstname="+req.UserFirstname,
			"user_lastname="+req.UserLastname,
			"user_password="+req.UserPassword,
			"ASSUME_SSL="+assumeSSL,
			"CONFIGURE_LETSENCRYPT=false",
			"CONFIGURE_FIREWALL=false",
		)

		stdout, _ := cmd.StdoutPipe()
		stderr, _ := cmd.StderrPipe()

		if err := cmd.Start(); err != nil {
			pteroBroadcast("[HATA] Kurulum başlatılamadı: " + err.Error())
			ptero.mu.Lock()
			ptero.status = "failed"
			ptero.mu.Unlock()
			return
		}

		go func() {
			scanner := bufio.NewScanner(stderr)
			for scanner.Scan() {
				pteroBroadcast("[ERR] " + scanner.Text())
			}
		}()

		scanner := bufio.NewScanner(stdout)
		for scanner.Scan() {
			pteroBroadcast(scanner.Text())
		}

		err := cmd.Wait()
		if err != nil {
			pteroBroadcast("[HATA] Kurulum başarısız: " + err.Error())
			ptero.mu.Lock()
			ptero.status = "failed"
			ptero.mu.Unlock()
			return
		}

		panelURL := fmt.Sprintf("%s://%s", schemeSSL, req.FQDN)
		pteroBroadcast("✓ Kurulum tamamlandı! Panel URL: " + panelURL)
		ptero.mu.Lock()
		ptero.status = "done"
		ptero.panelURL = panelURL
		ptero.mu.Unlock()
	}()

	return utils.SendSuccess(c, fiber.Map{"message": "kurulum başladı"})
}

func PteroConsoleWS(c *wscontrib.Conn) {
	token := c.Query("token")
	if _, err := utils.ValidateAccessToken(token); err != nil {
		c.WriteMessage(wscontrib.TextMessage, []byte("[hPanel] Yetkisiz\n"))
		return
	}

	// Send history
	ptero.mu.RLock()
	history := make([]string, len(ptero.lines))
	copy(history, ptero.lines)
	ptero.mu.RUnlock()
	for _, l := range history {
		c.WriteMessage(wscontrib.TextMessage, []byte(l+"\n"))
	}

	id, ch := pteroSubscribe()
	defer pteroUnsubscribe(id)

	done := make(chan struct{})
	go func() {
		defer close(done)
		for line := range ch {
			if err := c.WriteMessage(wscontrib.TextMessage, []byte(line+"\n")); err != nil {
				return
			}
		}
	}()

	for {
		if _, _, err := c.ReadMessage(); err != nil {
			break
		}
	}
	<-done
}
