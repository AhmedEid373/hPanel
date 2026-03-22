package handlers

import (
	"bufio"
	"crypto/tls"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

const (
	nginxAvailable = "/etc/nginx/sites-available"
	nginxEnabled   = "/etc/nginx/sites-enabled"
	wwwRoot        = "/var/www"
)

// domainRegex: RFC 1123 uyumlu domain formatı — path traversal ve injection engellemek için
var domainRegex = regexp.MustCompile(`^(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$`)

// validateDomain returns an error string if domain is invalid, empty string if OK.
func validateDomain(domain string) string {
	if domain == "" {
		return "domain gerekli"
	}
	if len(domain) > 253 {
		return "domain çok uzun"
	}
	if strings.Contains(domain, "..") || strings.Contains(domain, "/") || strings.Contains(domain, "\x00") {
		return "geçersiz domain karakterleri"
	}
	if !domainRegex.MatchString(domain) {
		return "geçersiz domain formatı (örnek: example.com)"
	}
	return ""
}

type Website struct {
	ID         string     `json:"id"`
	Domain     string     `json:"domain"`
	Type       string     `json:"type"` // static, php, proxy, redirect
	Root       string     `json:"root"`
	ProxyPass  string     `json:"proxy_pass"`
	RedirectTo string     `json:"redirect_to"`
	Enabled    bool       `json:"enabled"`
	SSL        bool       `json:"ssl"`
	SSLExpiry  string     `json:"ssl_expiry"`
	SSLDaysLeft int       `json:"ssl_days_left"`
	PHP        string     `json:"php_version"`
	CreatedAt  string     `json:"created_at"`
	Online     bool       `json:"online"`
	ConfigPath string     `json:"config_path"`
}

type CreateWebsiteReq struct {
	Domain    string `json:"domain"`
	Type      string `json:"type"`
	Root      string `json:"root"`
	ProxyPass string `json:"proxy_pass"`
	RedirectTo string `json:"redirect_to"`
	PHP       string `json:"php_version"`
	CreateDir bool   `json:"create_dir"`
}

func parseNginxConfig(path string) *Website {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	content := string(data)
	w := &Website{ConfigPath: path}

	// server_name
	if m := regexp.MustCompile(`server_name\s+([^\s;]+)`).FindStringSubmatch(content); len(m) > 1 {
		w.Domain = m[1]
		w.ID = m[1]
	}
	if w.Domain == "" {
		w.ID = filepath.Base(path)
		w.Domain = w.ID
	}

	// root
	if m := regexp.MustCompile(`root\s+([^\s;]+)`).FindStringSubmatch(content); len(m) > 1 {
		w.Root = m[1]
	}

	// proxy_pass
	if m := regexp.MustCompile(`proxy_pass\s+([^\s;]+)`).FindStringSubmatch(content); len(m) > 1 {
		w.ProxyPass = m[1]
		w.Type = "proxy"
	}

	// redirect
	if strings.Contains(content, "return 301") {
		if m := regexp.MustCompile(`return 301\s+([^\s;]+)`).FindStringSubmatch(content); len(m) > 1 {
			if !strings.Contains(m[1], "$") {
				w.RedirectTo = m[1]
				w.Type = "redirect"
			}
		}
	}

	// php-fpm
	if strings.Contains(content, "fastcgi_pass") {
		w.Type = "php"
		if m := regexp.MustCompile(`fastcgi_pass unix:/run/php/php([0-9.]+)-fpm`).FindStringSubmatch(content); len(m) > 1 {
			w.PHP = m[1]
		} else {
			w.PHP = "8.3"
		}
	}

	// ssl
	if strings.Contains(content, "ssl_certificate") {
		w.SSL = true
		if m := regexp.MustCompile(`ssl_certificate\s+([^\s;]+)`).FindStringSubmatch(content); len(m) > 1 {
			certPath := m[1]
			if cert, err := tls.LoadX509KeyPair(certPath, strings.Replace(certPath, "fullchain", "privkey", 1)); err == nil {
				if len(cert.Certificate) > 0 {
					if parsed, err := tls.X509KeyPair([]byte{}, []byte{}); err == nil {
						_ = parsed
					}
				}
			}
			// Parse cert expiry directly
			if certData, err := os.ReadFile(certPath); err == nil {
				if cert, err := parseCertExpiry(string(certData)); err == nil {
					w.SSLExpiry = cert.Format("2006-01-02")
					w.SSLDaysLeft = int(time.Until(cert).Hours() / 24)
				}
			}
		}
	}

	if w.Type == "" {
		if w.Root != "" {
			w.Type = "static"
		} else {
			w.Type = "static"
		}
	}

	// file mtime as created_at
	if info, err := os.Stat(path); err == nil {
		w.CreatedAt = info.ModTime().Format("2006-01-02")
	}

	return w
}

func parseCertExpiry(pemData string) (time.Time, error) {
	cmd := exec.Command("openssl", "x509", "-noout", "-enddate")
	cmd.Stdin = strings.NewReader(pemData)
	out, err := cmd.Output()
	if err != nil {
		return time.Time{}, err
	}
	line := strings.TrimSpace(string(out))
	line = strings.TrimPrefix(line, "notAfter=")
	t, err := time.Parse("Jan  2 15:04:05 2006 GMT", line)
	if err != nil {
		t, err = time.Parse("Jan 2 15:04:05 2006 GMT", line)
	}
	return t, err
}

func checkOnline(domain string, ssl bool) bool {
	scheme := "http"
	if ssl {
		scheme = "https"
	}
	client := &http.Client{
		Timeout: 3 * time.Second,
		Transport: &http.Transport{
			TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
		},
	}
	resp, err := client.Get(scheme + "://" + domain)
	if err != nil {
		return false
	}
	resp.Body.Close()
	return resp.StatusCode < 500
}

func ListWebsites(c *fiber.Ctx) error {
	entries, err := os.ReadDir(nginxAvailable)
	if err != nil {
		return utils.SendError(c, 500, "Nginx sites-available okunamadı")
	}

	var sites []*Website
	for _, e := range entries {
		if e.IsDir() || e.Name() == "default" {
			continue
		}
		path := filepath.Join(nginxAvailable, e.Name())
		w := parseNginxConfig(path)
		if w == nil {
			continue
		}
		// Check enabled
		linkPath := filepath.Join(nginxEnabled, e.Name())
		if _, err := os.Lstat(linkPath); err == nil {
			w.Enabled = true
		}
		sites = append(sites, w)
	}

	return utils.SendSuccess(c, sites)
}

func GetWebsite(c *fiber.Ctx) error {
	id := c.Params("id")
	path := filepath.Join(nginxAvailable, id)
	w := parseNginxConfig(path)
	if w == nil {
		return utils.SendError(c, 404, "Site bulunamadı")
	}
	linkPath := filepath.Join(nginxEnabled, id)
	if _, err := os.Lstat(linkPath); err == nil {
		w.Enabled = true
	}
	w.Online = checkOnline(w.Domain, w.SSL)
	return utils.SendSuccess(c, w)
}

func CreateWebsite(c *fiber.Ctx) error {
	var req CreateWebsiteReq
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, 400, "Geçersiz veri")
	}
	// Sanitize + validate domain
	req.Domain = strings.ToLower(strings.TrimSpace(req.Domain))
	if errMsg := validateDomain(req.Domain); errMsg != "" {
		return utils.SendError(c, 400, errMsg)
	}
	filename := req.Domain
	configPath := filepath.Join(nginxAvailable, filename)

	if _, err := os.Stat(configPath); err == nil {
		return utils.SendError(c, 409, "Bu domain için config zaten var")
	}

	if req.Root == "" {
		req.Root = filepath.Join(wwwRoot, req.Domain)
	}
	if req.PHP == "" {
		req.PHP = "8.3"
	}

	// Create webroot if needed
	if req.CreateDir && req.Type != "proxy" && req.Type != "redirect" {
		os.MkdirAll(req.Root, 0755)
		// Create placeholder index
		indexPath := filepath.Join(req.Root, "index.html")
		if _, err := os.Stat(indexPath); os.IsNotExist(err) {
			html := fmt.Sprintf(`<!DOCTYPE html>
<html>
<head><title>%s</title><meta charset="utf-8">
<style>body{font-family:sans-serif;background:#111;color:#eee;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}
.box{text-align:center;}.domain{font-size:2em;font-weight:bold;color:#00ffe5;}.sub{color:#666;margin-top:.5em;}</style>
</head>
<body><div class="box"><div class="domain">%s</div><div class="sub">hPanel tarafından oluşturuldu</div></div></body>
</html>`, req.Domain, req.Domain)
			os.WriteFile(indexPath, []byte(html), 0644)
		}
		exec.Command("chown", "-R", "www-data:www-data", req.Root).Run()
	}

	config := generateNginxConfig(req)
	if err := os.WriteFile(configPath, []byte(config), 0644); err != nil {
		return utils.SendError(c, 500, "Config yazılamadı: "+err.Error())
	}

	// Enable by default
	linkPath := filepath.Join(nginxEnabled, filename)
	os.Remove(linkPath)
	if err := os.Symlink(configPath, linkPath); err != nil {
		return utils.SendError(c, 500, "Symlink oluşturulamadı")
	}

	exec.Command("nginx", "-t").Run()
	exec.Command("systemctl", "reload", "nginx").Run()

	return utils.SendSuccess(c, fiber.Map{"message": "Site oluşturuldu", "id": filename})
}

func generateNginxConfig(req CreateWebsiteReq) string {
	switch req.Type {
	case "proxy":
		return fmt.Sprintf(`server {
    listen 80;
    server_name %s;

    location / {
        proxy_pass %s;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300;
        proxy_connect_timeout 300;
    }

    access_log /var/log/nginx/%s.access.log;
    error_log  /var/log/nginx/%s.error.log;
}
`, req.Domain, req.ProxyPass, req.Domain, req.Domain)

	case "php":
		return fmt.Sprintf(`server {
    listen 80;
    server_name %s;
    root %s;
    index index.php index.html;

    client_max_body_size 64m;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php%s-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ /\.ht { deny all; }
    location ~ /\.git { deny all; }

    access_log /var/log/nginx/%s.access.log;
    error_log  /var/log/nginx/%s.error.log;
}
`, req.Domain, req.Root, req.PHP, req.Domain, req.Domain)

	case "redirect":
		return fmt.Sprintf(`server {
    listen 80;
    server_name %s;
    return 301 %s$request_uri;
}
`, req.Domain, req.RedirectTo)

	default: // static
		return fmt.Sprintf(`server {
    listen 80;
    server_name %s;
    root %s;
    index index.html index.htm;

    location / {
        try_files $uri $uri/ =404;
    }

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    access_log /var/log/nginx/%s.access.log;
    error_log  /var/log/nginx/%s.error.log;
}
`, req.Domain, req.Root, req.Domain, req.Domain)
	}
}

func ToggleWebsite(c *fiber.Ctx) error {
	id := c.Params("id")
	linkPath := filepath.Join(nginxEnabled, id)
	configPath := filepath.Join(nginxAvailable, id)

	if _, err := os.Stat(configPath); os.IsNotExist(err) {
		return utils.SendError(c, 404, "Site bulunamadı")
	}

	enabled := false
	if _, err := os.Lstat(linkPath); err == nil {
		os.Remove(linkPath)
		enabled = false
	} else {
		os.Symlink(configPath, linkPath)
		enabled = true
	}

	if out, err := exec.Command("nginx", "-t").CombinedOutput(); err != nil {
		if !enabled {
			os.Symlink(configPath, linkPath)
		} else {
			os.Remove(linkPath)
		}
		return utils.SendError(c, 500, "Nginx config hatası: "+string(out))
	}
	exec.Command("systemctl", "reload", "nginx").Run()
	return utils.SendSuccess(c, fiber.Map{"enabled": enabled})
}

func DeleteWebsite(c *fiber.Ctx) error {
	id := c.Params("id")
	linkPath := filepath.Join(nginxEnabled, id)
	configPath := filepath.Join(nginxAvailable, id)

	os.Remove(linkPath)
	if err := os.Remove(configPath); err != nil {
		return utils.SendError(c, 500, "Config silinemedi")
	}
	exec.Command("systemctl", "reload", "nginx").Run()
	return utils.SendSuccess(c, fiber.Map{"message": "Silindi"})
}

func RequestSSL(c *fiber.Ctx) error {
	id := c.Params("id")
	configPath := filepath.Join(nginxAvailable, id)
	w := parseNginxConfig(configPath)
	if w == nil {
		return utils.SendError(c, 404, "Site bulunamadı")
	}

	// Run certbot
	out, err := exec.Command("certbot", "--nginx",
		"-d", w.Domain,
		"--non-interactive",
		"--agree-tos",
		"--email", "iletisim@bilgicoderteam.tr",
		"--redirect",
	).CombinedOutput()

	if err != nil {
		return utils.SendError(c, 500, "Certbot hatası: "+string(out))
	}

	exec.Command("systemctl", "reload", "nginx").Run()
	return utils.SendSuccess(c, fiber.Map{"message": "SSL sertifikası alındı", "output": string(out)})
}

func GetWebsiteLogs(c *fiber.Ctx) error {
	id := c.Params("id")
	logType := c.Query("type", "access") // access | error
	lines := c.QueryInt("lines", 100)

	logPath := fmt.Sprintf("/var/log/nginx/%s.%s.log", id, logType)

	f, err := os.Open(logPath)
	if err != nil {
		// Try default nginx log
		logPath = fmt.Sprintf("/var/log/nginx/%s.log", logType)
		f, err = os.Open(logPath)
		if err != nil {
			return utils.SendSuccess(c, []string{})
		}
	}
	defer f.Close()

	var allLines []string
	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		allLines = append(allLines, scanner.Text())
	}

	start := 0
	if len(allLines) > lines {
		start = len(allLines) - lines
	}
	return utils.SendSuccess(c, allLines[start:])
}

func GetWebsiteConfig(c *fiber.Ctx) error {
	id := c.Params("id")
	configPath := filepath.Join(nginxAvailable, id)
	data, err := os.ReadFile(configPath)
	if err != nil {
		return utils.SendError(c, 404, "Config bulunamadı")
	}
	return utils.SendSuccess(c, fiber.Map{"content": string(data), "path": configPath})
}

func SaveWebsiteConfig(c *fiber.Ctx) error {
	id := c.Params("id")
	configPath := filepath.Join(nginxAvailable, id)

	var body struct {
		Content string `json:"content"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, 400, "Geçersiz veri")
	}

	// Backup
	backupPath := configPath + ".bak"
	if data, err := os.ReadFile(configPath); err == nil {
		os.WriteFile(backupPath, data, 0644)
	}

	if err := os.WriteFile(configPath, []byte(body.Content), 0644); err != nil {
		return utils.SendError(c, 500, "Yazılamadı")
	}

	if out, err := exec.Command("nginx", "-t").CombinedOutput(); err != nil {
		// Restore backup
		if data, err2 := os.ReadFile(backupPath); err2 == nil {
			os.WriteFile(configPath, data, 0644)
		}
		return utils.SendError(c, 400, "Nginx hatalı config: "+string(out))
	}

	exec.Command("systemctl", "reload", "nginx").Run()
	return utils.SendSuccess(c, fiber.Map{"message": "Config kaydedildi ve nginx yeniden yüklendi"})
}

func CheckWebsiteOnline(c *fiber.Ctx) error {
	id := c.Params("id")
	configPath := filepath.Join(nginxAvailable, id)
	w := parseNginxConfig(configPath)
	if w == nil {
		return utils.SendError(c, 404, "Site bulunamadı")
	}
	online := checkOnline(w.Domain, w.SSL)
	return utils.SendSuccess(c, fiber.Map{"online": online, "domain": w.Domain})
}

// exec.Command doesn't have .Input — add helper
func init() {}
