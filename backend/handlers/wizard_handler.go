package handlers

import (
	"fmt"
	"html"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

type WizardConfig struct {
	Template    string            `json:"template"`    // landing, portfolio, business, soon, linkbio, blog
	SiteName    string            `json:"site_name"`
	Tagline     string            `json:"tagline"`
	Description string            `json:"description"`
	BtnText     string            `json:"btn_text"`
	BtnURL      string            `json:"btn_url"`
	Email       string            `json:"email"`
	Phone       string            `json:"phone"`
	Scheme      string            `json:"scheme"`      // dark, light
	AccentColor string            `json:"accent_color"`
	BgColor     string            `json:"bg_color"`
	TextColor   string            `json:"text_color"`
	Links       []WizardLink      `json:"links"`
	Sections    []WizardSection   `json:"sections"`
	Domain      string            `json:"domain"`
	Webroot     string            `json:"webroot"`
	CreateNginx bool              `json:"create_nginx"`
}

type WizardLink struct {
	Label string `json:"label"`
	URL   string `json:"url"`
	Icon  string `json:"icon"`
}

type WizardSection struct {
	Title string `json:"title"`
	Body  string `json:"body"`
	Icon  string `json:"icon"`
}

func defaultConfig(cfg *WizardConfig) {
	if cfg.AccentColor == "" { cfg.AccentColor = "#00ffe5" }
	if cfg.Scheme == "light" {
		if cfg.BgColor == ""   { cfg.BgColor = "#ffffff" }
		if cfg.TextColor == "" { cfg.TextColor = "#111111" }
	} else {
		if cfg.BgColor == ""   { cfg.BgColor = "#0d0d0d" }
		if cfg.TextColor == "" { cfg.TextColor = "#e2e8f0" }
	}
	if cfg.SiteName == ""  { cfg.SiteName = "Site Adı" }
	if cfg.Tagline == ""   { cfg.Tagline = "Mükemmel bir şeyler inşa edin" }
	if cfg.BtnText == ""   { cfg.BtnText = "Başlayın" }
}

// POST /websites/wizard/preview
func WizardPreview(c *fiber.Ctx) error {
	var cfg WizardConfig
	if err := c.BodyParser(&cfg); err != nil {
		return utils.SendError(c, 400, "Geçersiz veri")
	}
	defaultConfig(&cfg)
	html := generateSite(&cfg)
	c.Set("Content-Type", "text/html; charset=utf-8")
	return c.SendString(html)
}

// POST /websites/wizard/create
func WizardCreate(c *fiber.Ctx) error {
	var cfg WizardConfig
	if err := c.BodyParser(&cfg); err != nil {
		return utils.SendError(c, 400, "Geçersiz veri")
	}
	defaultConfig(&cfg)

	if cfg.Webroot == "" && cfg.Domain != "" {
		cfg.Webroot = "/var/www/" + cfg.Domain
	}
	if cfg.Webroot == "" {
		return utils.SendError(c, 400, "Webroot veya domain gerekli")
	}

	if err := os.MkdirAll(cfg.Webroot, 0755); err != nil {
		return utils.SendError(c, 500, "Dizin oluşturulamadı: "+err.Error())
	}

	siteHTML := generateSite(&cfg)
	indexPath := filepath.Join(cfg.Webroot, "index.html")
	if err := os.WriteFile(indexPath, []byte(siteHTML), 0644); err != nil {
		return utils.SendError(c, 500, "Dosya yazılamadı: "+err.Error())
	}
	exec.Command("chown", "-R", "www-data:www-data", cfg.Webroot).Run()

	// Create nginx config if requested
	if cfg.CreateNginx && cfg.Domain != "" {
		req := CreateWebsiteReq{
			Domain:    cfg.Domain,
			Type:      "static",
			Root:      cfg.Webroot,
			CreateDir: false,
		}
		config := generateNginxConfig(req)
		configPath := filepath.Join(nginxAvailable, cfg.Domain)
		if _, err := os.Stat(configPath); os.IsNotExist(err) {
			os.WriteFile(configPath, []byte(config), 0644)
			linkPath := filepath.Join(nginxEnabled, cfg.Domain)
			os.Symlink(configPath, linkPath)
			if out, err := exec.Command("nginx", "-t").CombinedOutput(); err == nil {
				exec.Command("systemctl", "reload", "nginx").Run()
			} else {
				os.Remove(linkPath)
				os.Remove(configPath)
				return utils.SendError(c, 500, "Nginx hatası: "+string(out))
			}
		}
	}

	return utils.SendSuccess(c, fiber.Map{
		"message": "Site oluşturuldu!",
		"path":    indexPath,
		"url":     fmt.Sprintf("http://%s", cfg.Domain),
	})
}

func generateSite(cfg *WizardConfig) string {
	switch cfg.Template {
	case "portfolio":
		return tmplPortfolio(cfg)
	case "business":
		return tmplBusiness(cfg)
	case "soon":
		return tmplComingSoon(cfg)
	case "linkbio":
		return tmplLinkBio(cfg)
	case "blog":
		return tmplBlog(cfg)
	default:
		return tmplLanding(cfg)
	}
}

func e(s string) string { return html.EscapeString(s) }

func colorVars(cfg *WizardConfig) string {
	// Derive surface colors from bg
	return fmt.Sprintf(`
		--bg: %s;
		--text: %s;
		--accent: %s;
		--surface: color-mix(in srgb, %s 92%%, %s);
		--border: color-mix(in srgb, %s 85%%, %s);
		--muted: color-mix(in srgb, %s 50%%, transparent);
	`, cfg.BgColor, cfg.TextColor, cfg.AccentColor,
		cfg.BgColor, cfg.TextColor,
		cfg.BgColor, cfg.TextColor,
		cfg.TextColor)
}

// ──────────────────────────────────────────
// TEMPLATE 1: Landing Page
// ──────────────────────────────────────────
func tmplLanding(cfg *WizardConfig) string {
	sections := ""
	for _, s := range cfg.Sections {
		sections += fmt.Sprintf(`
		<div class="feature-card">
			<div class="feature-icon">%s</div>
			<h3>%s</h3>
			<p>%s</p>
		</div>`, e(s.Icon), e(s.Title), e(s.Body))
	}
	if sections == "" {
		sections = `
		<div class="feature-card"><div class="feature-icon">⚡</div><h3>Hızlı</h3><p>Yıldırım hızında performans ile kullanıcılarınızı etkileyin.</p></div>
		<div class="feature-card"><div class="feature-icon">🔒</div><h3>Güvenli</h3><p>Endüstri standardı güvenlik ile verileriniz her zaman koruma altında.</p></div>
		<div class="feature-card"><div class="feature-icon">🎯</div><h3>Kolay</h3><p>Sezgisel arayüz sayesinde dakikalar içinde başlayın.</p></div>`
	}

	btnURL := cfg.BtnURL
	if btnURL == "" { btnURL = "#features" }

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s</title>
<style>
:root{%s}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);line-height:1.6}
nav{position:fixed;top:0;left:0;right:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:1rem 2rem;backdrop-filter:blur(12px);background:color-mix(in srgb,var(--bg) 80%%,transparent);border-bottom:1px solid var(--border)}
.nav-logo{font-weight:800;font-size:1.1rem;color:var(--accent)}
.nav-btn{background:var(--accent);color:var(--bg);padding:.4rem 1.2rem;border-radius:999px;text-decoration:none;font-size:.85rem;font-weight:600;transition:opacity .2s}
.nav-btn:hover{opacity:.8}
.hero{min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:6rem 2rem 4rem;position:relative;overflow:hidden}
.hero::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 80%% 60%% at 50%% 40%%,color-mix(in srgb,var(--accent) 8%%,transparent),transparent);pointer-events:none}
.hero-badge{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .9rem;border-radius:999px;border:1px solid var(--border);background:var(--surface);font-size:.75rem;margin-bottom:1.5rem;color:var(--accent)}
.hero h1{font-size:clamp(2.5rem,6vw,5rem);font-weight:900;letter-spacing:-.03em;line-height:1.05;margin-bottom:1.2rem}
.hero h1 span{color:var(--accent)}
.hero p{font-size:1.15rem;max-width:520px;margin:0 auto 2.5rem;opacity:.7}
.hero-actions{display:flex;gap:1rem;justify-content:center;flex-wrap:wrap}
.btn-accent{background:var(--accent);color:var(--bg);padding:.75rem 2rem;border-radius:999px;text-decoration:none;font-weight:700;font-size:.95rem;transition:all .2s;display:inline-flex;align-items:center;gap:.5rem}
.btn-accent:hover{opacity:.85;transform:translateY(-1px)}
.btn-ghost{border:1px solid var(--border);color:var(--text);padding:.75rem 2rem;border-radius:999px;text-decoration:none;font-weight:600;font-size:.95rem;transition:all .2s}
.btn-ghost:hover{border-color:var(--accent);color:var(--accent)}
#features{padding:6rem 2rem}
.section-label{text-align:center;font-size:.75rem;font-weight:700;letter-spacing:.15em;color:var(--accent);text-transform:uppercase;margin-bottom:.75rem}
.section-title{text-align:center;font-size:clamp(1.8rem,4vw,3rem);font-weight:800;margin-bottom:1rem;letter-spacing:-.02em}
.section-sub{text-align:center;opacity:.6;max-width:480px;margin:0 auto 3rem}
.features-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1.5rem;max-width:1000px;margin:0 auto}
.feature-card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:2rem;transition:all .3s}
.feature-card:hover{border-color:var(--accent);transform:translateY(-3px);box-shadow:0 8px 32px color-mix(in srgb,var(--accent) 10%%,transparent)}
.feature-icon{font-size:2rem;margin-bottom:1rem}
.feature-card h3{font-size:1.1rem;font-weight:700;margin-bottom:.5rem}
.feature-card p{opacity:.6;font-size:.9rem}
.cta-section{padding:6rem 2rem;text-align:center;background:var(--surface)}
.cta-section h2{font-size:clamp(1.8rem,4vw,3rem);font-weight:800;margin-bottom:1rem}
.cta-section p{opacity:.6;margin-bottom:2.5rem;max-width:440px;margin-left:auto;margin-right:auto}
footer{padding:2rem;text-align:center;border-top:1px solid var(--border);opacity:.4;font-size:.85rem}
</style>
</head>
<body>
<nav>
  <div class="nav-logo">%s</div>
  <a href="%s" class="nav-btn">%s</a>
</nav>
<section class="hero">
  <div>
    <div class="hero-badge">✨ Hoş Geldiniz</div>
    <h1>%s<br><span>%s</span></h1>
    <p>%s</p>
    <div class="hero-actions">
      <a href="%s" class="btn-accent">%s →</a>
      <a href="#features" class="btn-ghost">Daha Fazla</a>
    </div>
  </div>
</section>
<section id="features">
  <div class="section-label">Özellikler</div>
  <h2 class="section-title">Neden Biz?</h2>
  <p class="section-sub">İhtiyaçlarınıza göre tasarlanmış çözümler</p>
  <div class="features-grid">%s</div>
</section>
<section class="cta-section">
  <h2>Hemen Başlayın</h2>
  <p>%s</p>
  <a href="%s" class="btn-accent">%s →</a>
</section>
<footer><p>© 2026 %s · hPanel ile oluşturuldu</p></footer>
</body></html>`,
		e(cfg.SiteName), colorVars(cfg),
		e(cfg.SiteName), btnURL, e(cfg.BtnText),
		e(cfg.SiteName), e(cfg.Tagline),
		e(cfg.Description),
		btnURL, e(cfg.BtnText),
		sections,
		e(cfg.Description), btnURL, e(cfg.BtnText),
		e(cfg.SiteName))
}

// ──────────────────────────────────────────
// TEMPLATE 2: Portfolio
// ──────────────────────────────────────────
func tmplPortfolio(cfg *WizardConfig) string {
	works := ""
	for i, s := range cfg.Sections {
		colors := []string{"#f87171","#60a5fa","#a78bfa","#fbbf24","#4ade80","#fb7185"}
		c := colors[i%len(colors)]
		works += fmt.Sprintf(`<div class="work-card" style="--c:%s"><div class="work-num">0%d</div><h3>%s</h3><p>%s</p></div>`, c, i+1, e(s.Title), e(s.Body))
	}
	if works == "" {
		works = `
		<div class="work-card" style="--c:#f87171"><div class="work-num">01</div><h3>Proje Adı</h3><p>Projenizi burada açıklayın.</p></div>
		<div class="work-card" style="--c:#60a5fa"><div class="work-num">02</div><h3>Diğer Proje</h3><p>Bu da harika bir çalışma.</p></div>
		<div class="work-card" style="--c:#a78bfa"><div class="work-num">03</div><h3>Üçüncü Proje</h3><p>Portfolyonuza renk katın.</p></div>`
	}

	email := cfg.Email
	if email == "" { email = "iletisim@example.com" }

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s — Portfolio</title>
<style>
:root{%s}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:'Helvetica Neue',system-ui,sans-serif;background:var(--bg);color:var(--text)}
.container{max-width:900px;margin:0 auto;padding:0 2rem}
nav{padding:2rem;display:flex;justify-content:space-between;align-items:center}
.logo{font-weight:900;font-size:1.4rem;letter-spacing:-.04em}
.logo span{color:var(--accent)}
nav a{color:var(--text);text-decoration:none;opacity:.5;font-size:.9rem;transition:opacity .2s}
nav a:hover{opacity:1}
.hero{padding:6rem 2rem;border-bottom:1px solid var(--border)}
.hero-tag{font-size:.75rem;letter-spacing:.2em;text-transform:uppercase;color:var(--accent);margin-bottom:1.5rem}
.hero h1{font-size:clamp(3rem,8vw,6rem);font-weight:900;letter-spacing:-.05em;line-height:.95;margin-bottom:2rem}
.hero p{opacity:.6;max-width:440px;font-size:1.05rem;line-height:1.7}
.works{padding:5rem 2rem}
.section-header{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3rem;border-bottom:1px solid var(--border);padding-bottom:1rem}
.section-header h2{font-size:1.5rem;font-weight:800}
.section-header span{font-size:.8rem;opacity:.4}
.works-grid{display:grid;gap:1rem}
.work-card{border:1px solid var(--border);border-radius:12px;padding:2rem;display:flex;align-items:center;gap:2rem;transition:all .2s;cursor:pointer}
.work-card:hover{border-color:var(--c,var(--accent));background:color-mix(in srgb,var(--c,var(--accent)) 5%%,transparent);transform:translateX(6px)}
.work-num{font-size:2.5rem;font-weight:900;color:var(--c,var(--accent));opacity:.3;min-width:3rem}
.work-card h3{font-size:1.15rem;font-weight:700;margin-bottom:.3rem}
.work-card p{opacity:.5;font-size:.9rem}
.contact{padding:5rem 2rem;background:var(--surface);margin:2rem;border-radius:20px;text-align:center}
.contact h2{font-size:clamp(2rem,5vw,3.5rem);font-weight:900;margin-bottom:1rem;letter-spacing:-.03em}
.contact p{opacity:.6;margin-bottom:2rem}
.contact a{color:var(--accent);font-size:1.1rem;font-weight:700;text-decoration:none;border-bottom:2px solid var(--accent);padding-bottom:2px}
footer{padding:2rem;text-align:center;opacity:.3;font-size:.8rem}
</style>
</head>
<body>
<nav class="container">
  <div class="logo">%s<span>.</span></div>
  <div style="display:flex;gap:2rem">
    <a href="#works">İşler</a>
    <a href="#contact">İletişim</a>
  </div>
</nav>
<section class="hero container">
  <div class="hero-tag">Portfolio</div>
  <h1>%s</h1>
  <p>%s</p>
</section>
<section id="works" class="works container">
  <div class="section-header"><h2>Seçili Çalışmalar</h2><span>%d proje</span></div>
  <div class="works-grid">%s</div>
</section>
<section id="contact" class="contact">
  <h2>Birlikte Çalışalım</h2>
  <p>%s</p>
  <a href="mailto:%s">%s</a>
</section>
<footer><p>© 2026 %s</p></footer>
</body></html>`,
		e(cfg.SiteName), colorVars(cfg),
		e(cfg.SiteName),
		e(cfg.Tagline),
		e(cfg.Description),
		len(cfg.Sections), works,
		e(cfg.Description), email, email,
		e(cfg.SiteName))
}

// ──────────────────────────────────────────
// TEMPLATE 3: Business
// ──────────────────────────────────────────
func tmplBusiness(cfg *WizardConfig) string {
	services := ""
	for _, s := range cfg.Sections {
		services += fmt.Sprintf(`<div class="service"><div class="service-icon">%s</div><h3>%s</h3><p>%s</p></div>`, e(s.Icon), e(s.Title), e(s.Body))
	}
	if services == "" {
		services = `
		<div class="service"><div class="service-icon">🏗️</div><h3>Hizmet 1</h3><p>Profesyonel çözümler sunuyoruz.</p></div>
		<div class="service"><div class="service-icon">📊</div><h3>Hizmet 2</h3><p>Veriye dayalı kararlar alın.</p></div>
		<div class="service"><div class="service-icon">🤝</div><h3>Hizmet 3</h3><p>Güvenilir ortaklık ilişkisi.</p></div>`
	}

	phone := cfg.Phone
	if phone == "" { phone = "+90 (555) 000 00 00" }
	email := cfg.Email
	if email == "" { email = "info@example.com" }

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s</title>
<style>
:root{%s}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:system-ui,sans-serif;background:var(--bg);color:var(--text)}
nav{display:flex;align-items:center;justify-content:space-between;padding:1.2rem 3rem;border-bottom:1px solid var(--border);position:sticky;top:0;background:color-mix(in srgb,var(--bg) 90%%,transparent);backdrop-filter:blur(8px);z-index:100}
.nav-brand{font-weight:800;font-size:1.2rem}
.nav-links{display:flex;gap:2.5rem}
.nav-links a{text-decoration:none;color:var(--text);opacity:.6;font-size:.9rem;transition:.2s}
.nav-links a:hover{opacity:1}
.nav-cta{background:var(--accent);color:var(--bg);padding:.45rem 1.4rem;border-radius:8px;text-decoration:none;font-size:.85rem;font-weight:700}
.hero{display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:center;padding:5rem 3rem;min-height:80vh}
.hero-content h1{font-size:clamp(2rem,4vw,3.5rem);font-weight:900;line-height:1.1;margin-bottom:1.2rem;letter-spacing:-.03em}
.hero-content h1 em{font-style:normal;color:var(--accent)}
.hero-content p{opacity:.65;margin-bottom:2rem;font-size:1.05rem;line-height:1.7}
.hero-btns{display:flex;gap:1rem;flex-wrap:wrap}
.btn-primary{background:var(--accent);color:var(--bg);padding:.7rem 1.8rem;border-radius:8px;text-decoration:none;font-weight:700;transition:.2s}
.btn-primary:hover{opacity:.85}
.btn-sec{border:1.5px solid var(--border);color:var(--text);padding:.7rem 1.8rem;border-radius:8px;text-decoration:none;font-weight:600;transition:.2s}
.btn-sec:hover{border-color:var(--accent);color:var(--accent)}
.hero-visual{background:var(--surface);border-radius:20px;border:1px solid var(--border);aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;font-size:5rem}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--border);margin:0 3rem;border-radius:16px;overflow:hidden}
.stat{background:var(--surface);padding:2rem;text-align:center}
.stat-num{font-size:2.5rem;font-weight:900;color:var(--accent)}
.stat-label{opacity:.5;font-size:.85rem;margin-top:.25rem}
.services{padding:5rem 3rem}
.services h2{font-size:2rem;font-weight:800;margin-bottom:.5rem}
.services>p{opacity:.6;margin-bottom:3rem}
.services-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.5rem}
.service{border:1px solid var(--border);border-radius:14px;padding:1.75rem;transition:.25s}
.service:hover{border-color:var(--accent)}
.service-icon{font-size:2rem;margin-bottom:1rem}
.service h3{font-weight:700;margin-bottom:.4rem}
.service p{opacity:.55;font-size:.9rem}
.contact-bar{background:var(--accent);color:var(--bg);display:flex;align-items:center;justify-content:space-between;padding:2rem 3rem;gap:1rem;flex-wrap:wrap}
.contact-bar h3{font-size:1.3rem;font-weight:800}
.contact-bar p{opacity:.8;font-size:.9rem}
.contact-info{display:flex;gap:2rem;font-weight:600}
footer{padding:2rem 3rem;border-top:1px solid var(--border);display:flex;justify-content:space-between;opacity:.4;font-size:.85rem;flex-wrap:wrap;gap:1rem}
@media(max-width:768px){.hero{grid-template-columns:1fr}.hero-visual{display:none}.stats{grid-template-columns:1fr;margin:0 1rem}.nav-links{display:none}.services,.hero{padding:3rem 1.5rem}.contact-bar{flex-direction:column}}
</style>
</head>
<body>
<nav>
  <div class="nav-brand">%s</div>
  <div class="nav-links">
    <a href="#services">Hizmetler</a>
    <a href="#contact">İletişim</a>
  </div>
  <a href="#contact" class="nav-cta">İletişime Geç</a>
</nav>
<section class="hero">
  <div class="hero-content">
    <h1>%s <em>%s</em></h1>
    <p>%s</p>
    <div class="hero-btns">
      <a href="#services" class="btn-primary">Hizmetlerimiz</a>
      <a href="#contact" class="btn-sec">İletişim</a>
    </div>
  </div>
  <div class="hero-visual">🏢</div>
</section>
<div class="stats">
  <div class="stat"><div class="stat-num">500+</div><div class="stat-label">Mutlu Müşteri</div></div>
  <div class="stat"><div class="stat-num">10+</div><div class="stat-label">Yıl Deneyim</div></div>
  <div class="stat"><div class="stat-num">99%%</div><div class="stat-label">Memnuniyet</div></div>
</div>
<section id="services" class="services">
  <h2>Hizmetlerimiz</h2>
  <p>Size özel çözümler sunuyoruz</p>
  <div class="services-grid">%s</div>
</section>
<div id="contact" class="contact-bar">
  <div>
    <h3>Projenizi Konuşalım</h3>
    <p>Uzman ekibimiz size yardımcı olmaya hazır</p>
  </div>
  <div class="contact-info">
    <span>📞 %s</span>
    <span>✉️ %s</span>
  </div>
</div>
<footer>
  <span>© 2026 %s · Tüm hakları saklıdır.</span>
  <span>hPanel ile oluşturuldu</span>
</footer>
</body></html>`,
		e(cfg.SiteName), colorVars(cfg),
		e(cfg.SiteName),
		e(cfg.SiteName), e(cfg.Tagline),
		e(cfg.Description),
		services,
		phone, email,
		e(cfg.SiteName))
}

// ──────────────────────────────────────────
// TEMPLATE 4: Coming Soon
// ──────────────────────────────────────────
func tmplComingSoon(cfg *WizardConfig) string {
	email := cfg.Email
	if email == "" { email = "bilgi@example.com" }
	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s — Yakında</title>
<style>
:root{%s}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:system-ui,sans-serif;background:var(--bg);color:var(--text);min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:2rem;position:relative;overflow:hidden}
body::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 70%% 50%% at 50%% 50%%,color-mix(in srgb,var(--accent) 12%%,transparent),transparent)}
.logo{font-size:1.4rem;font-weight:900;margin-bottom:3rem;position:relative}
.logo::after{content:'';display:block;width:2rem;height:3px;background:var(--accent);margin:.5rem auto 0;border-radius:2px}
h1{font-size:clamp(3rem,10vw,7rem);font-weight:900;letter-spacing:-.05em;line-height:.9;position:relative}
.h1-sub{color:var(--accent)}
.tagline{opacity:.6;margin:1.5rem 0 3rem;font-size:1.05rem;max-width:420px;position:relative}
.countdown{display:flex;gap:2rem;justify-content:center;margin-bottom:3.5rem;flex-wrap:wrap;position:relative}
.countdown-item{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:1.25rem 1.75rem;min-width:80px}
.countdown-num{font-size:2.5rem;font-weight:900;color:var(--accent);font-variant-numeric:tabular-nums;line-height:1}
.countdown-label{font-size:.7rem;opacity:.5;text-transform:uppercase;letter-spacing:.1em;margin-top:.3rem}
.notify{display:flex;gap:.5rem;max-width:380px;position:relative}
.notify input{flex:1;background:var(--surface);border:1.5px solid var(--border);color:var(--text);padding:.75rem 1rem;border-radius:10px;font-size:.9rem;outline:none;transition:.2s}
.notify input:focus{border-color:var(--accent)}
.notify button{background:var(--accent);color:var(--bg);border:none;padding:.75rem 1.4rem;border-radius:10px;font-weight:700;font-size:.9rem;cursor:pointer;white-space:nowrap;transition:.2s}
.notify button:hover{opacity:.85}
.socials{display:flex;gap:1rem;margin-top:2rem;position:relative}
.social-link{width:40px;height:40px;border:1px solid var(--border);border-radius:50%%;display:flex;align-items:center;justify-content:center;text-decoration:none;color:var(--text);transition:.2s;font-size:1rem}
.social-link:hover{border-color:var(--accent);color:var(--accent)}
</style>
</head>
<body>
<div class="logo">%s</div>
<h1>Yakında<br><span class="h1-sub">Geliyor.</span></h1>
<p class="tagline">%s</p>
<div class="countdown" id="cd">
  <div class="countdown-item"><div class="countdown-num" id="cd-d">00</div><div class="countdown-label">Gün</div></div>
  <div class="countdown-item"><div class="countdown-num" id="cd-h">00</div><div class="countdown-label">Saat</div></div>
  <div class="countdown-item"><div class="countdown-num" id="cd-m">00</div><div class="countdown-label">Dakika</div></div>
  <div class="countdown-item"><div class="countdown-num" id="cd-s">00</div><div class="countdown-label">Saniye</div></div>
</div>
<div class="notify">
  <input type="email" placeholder="E-posta adresiniz">
  <button onclick="alert('Teşekkürler! Haberdar edeceğiz.')">Bildir</button>
</div>
<div class="socials">
  <a href="mailto:%s" class="social-link">✉</a>
</div>
<script>
const target = new Date(Date.now()+30*24*60*60*1000);
function tick(){
  const d=target-Date.now(),D=Math.floor(d/864e5),H=Math.floor(d/36e5)%%24,M=Math.floor(d/6e4)%%60,S=Math.floor(d/1e3)%%60;
  document.getElementById('cd-d').textContent=String(D).padStart(2,'0');
  document.getElementById('cd-h').textContent=String(H).padStart(2,'0');
  document.getElementById('cd-m').textContent=String(M).padStart(2,'0');
  document.getElementById('cd-s').textContent=String(S).padStart(2,'0');
}
tick();setInterval(tick,1000);
</script>
</body></html>`,
		e(cfg.SiteName), colorVars(cfg),
		e(cfg.SiteName), e(cfg.Tagline), email)
}

// ──────────────────────────────────────────
// TEMPLATE 5: Link in Bio
// ──────────────────────────────────────────
func tmplLinkBio(cfg *WizardConfig) string {
	links := ""
	for _, l := range cfg.Links {
		icon := l.Icon
		if icon == "" { icon = "🔗" }
		links += fmt.Sprintf(`<a href="%s" class="link-btn" target="_blank" rel="noopener"><span class="link-icon">%s</span><span>%s</span><span class="link-arrow">→</span></a>`,
			e(l.URL), e(icon), e(l.Label))
	}
	if links == "" {
		links = `
		<a href="#" class="link-btn"><span class="link-icon">🌐</span><span>Web Sitesi</span><span class="link-arrow">→</span></a>
		<a href="#" class="link-btn"><span class="link-icon">📸</span><span>Instagram</span><span class="link-arrow">→</span></a>
		<a href="#" class="link-btn"><span class="link-icon">🐦</span><span>Twitter / X</span><span class="link-arrow">→</span></a>
		<a href="#" class="link-btn"><span class="link-icon">▶️</span><span>YouTube</span><span class="link-arrow">→</span></a>`
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s</title>
<style>
:root{%s}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:system-ui,sans-serif;background:var(--bg);color:var(--text);min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem;position:relative;overflow:hidden}
body::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 60%% 40%% at 50%% 30%%,color-mix(in srgb,var(--accent) 15%%,transparent),transparent)}
.card{width:100%%;max-width:420px;position:relative}
.avatar{width:80px;height:80px;border-radius:50%%;background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 60%%,var(--bg)));margin:0 auto 1rem;display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:900;color:var(--bg)}
.name{font-size:1.4rem;font-weight:800;text-align:center;margin-bottom:.3rem}
.bio{text-align:center;opacity:.55;font-size:.9rem;margin-bottom:2rem;line-height:1.5}
.links{display:flex;flex-direction:column;gap:.75rem}
.link-btn{display:flex;align-items:center;gap:1rem;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1rem 1.25rem;text-decoration:none;color:var(--text);transition:all .2s;font-weight:600}
.link-btn:hover{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 8%%,var(--surface));transform:scale(1.02)}
.link-icon{font-size:1.2rem;width:2rem;text-align:center}
.link-btn>span:nth-child(2){flex:1}
.link-arrow{opacity:.3;font-size:.9rem}
.footer{text-align:center;margin-top:2rem;font-size:.75rem;opacity:.25}
</style>
</head>
<body>
<div class="card">
  <div class="avatar">%s</div>
  <div class="name">%s</div>
  <div class="bio">%s</div>
  <div class="links">%s</div>
  <div class="footer">hPanel ile oluşturuldu</div>
</div>
</body></html>`,
		e(cfg.SiteName), colorVars(cfg),
		string([]rune(cfg.SiteName)[0:1]),
		e(cfg.SiteName), e(cfg.Description), links)
}

// ──────────────────────────────────────────
// TEMPLATE 6: Blog
// ──────────────────────────────────────────
func tmplBlog(cfg *WizardConfig) string {
	posts := ""
	for i, s := range cfg.Sections {
		date := fmt.Sprintf("22 Mart 2026")
		posts += fmt.Sprintf(`
		<article class="post-card">
		  <div class="post-meta"><span class="post-cat">%s</span><span>%s</span></div>
		  <h2><a href="#">%s</a></h2>
		  <p>%s</p>
		  <a href="#" class="read-more">Devamını Oku →</a>
		</article>`, fmt.Sprintf("Kategori %d", i+1), date, e(s.Title), e(s.Body))
	}
	if posts == "" {
		posts = `
		<article class="post-card"><div class="post-meta"><span class="post-cat">Teknoloji</span><span>22 Mart 2026</span></div><h2><a href="#">İlk Blog Yazınız</a></h2><p>Harika bir içerik yazın ve dünyayla paylaşın. Blogunuz başlamaya hazır.</p><a href="#" class="read-more">Devamını Oku →</a></article>
		<article class="post-card"><div class="post-meta"><span class="post-cat">Genel</span><span>21 Mart 2026</span></div><h2><a href="#">İkinci Yazı</a></h2><p>İkinci yazınızı buraya ekleyin. Okuyucularınızı bilgi ile besleyin.</p><a href="#" class="read-more">Devamını Oku →</a></article>`
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s</title>
<style>
:root{%s}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:Georgia,'Times New Roman',serif;background:var(--bg);color:var(--text)}
nav{display:flex;align-items:center;justify-content:space-between;padding:1.5rem 3rem;border-bottom:1px solid var(--border);font-family:system-ui,sans-serif}
.nav-brand{font-size:1.3rem;font-weight:800;font-family:Georgia,serif}
.nav-brand span{color:var(--accent)}
.nav-links{display:flex;gap:2rem}
.nav-links a{text-decoration:none;color:var(--text);opacity:.6;font-size:.88rem;transition:.2s}
.nav-links a:hover{opacity:1;color:var(--accent)}
.hero{padding:4rem 3rem 3rem;border-bottom:1px solid var(--border);max-width:800px}
.hero-label{font-family:system-ui,sans-serif;font-size:.75rem;letter-spacing:.15em;text-transform:uppercase;color:var(--accent);margin-bottom:1rem}
.hero h1{font-size:clamp(2rem,5vw,3.5rem);font-weight:900;line-height:1.1;margin-bottom:1rem;letter-spacing:-.02em}
.hero p{opacity:.65;font-size:1.05rem;line-height:1.7;font-family:system-ui,sans-serif}
.main{display:grid;grid-template-columns:1fr 300px;gap:3rem;padding:3rem;max-width:1100px;margin:0 auto}
.posts{display:flex;flex-direction:column;gap:2.5rem}
.post-card{padding-bottom:2.5rem;border-bottom:1px solid var(--border)}
.post-card:last-child{border-bottom:none}
.post-meta{display:flex;gap:1rem;font-family:system-ui,sans-serif;font-size:.8rem;opacity:.5;margin-bottom:.6rem}
.post-cat{color:var(--accent);opacity:1;font-weight:600}
.post-card h2{font-size:1.4rem;font-weight:800;margin-bottom:.6rem;letter-spacing:-.02em}
.post-card h2 a{text-decoration:none;color:var(--text);transition:.2s}
.post-card h2 a:hover{color:var(--accent)}
.post-card p{opacity:.65;line-height:1.7;font-size:.95rem;margin-bottom:1rem}
.read-more{font-family:system-ui,sans-serif;color:var(--accent);text-decoration:none;font-size:.85rem;font-weight:600}
.sidebar{font-family:system-ui,sans-serif}
.sidebar-box{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:1.5rem;margin-bottom:1.5rem}
.sidebar-box h3{font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.1em;opacity:.5;margin-bottom:1rem}
.tag{display:inline-block;padding:.2rem .7rem;background:var(--bg);border:1px solid var(--border);border-radius:999px;font-size:.8rem;margin:.2rem;cursor:pointer;transition:.2s}
.tag:hover{border-color:var(--accent);color:var(--accent)}
footer{padding:2rem 3rem;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-family:system-ui,sans-serif;font-size:.8rem;opacity:.4;flex-wrap:wrap;gap:1rem}
@media(max-width:768px){.main{grid-template-columns:1fr}.sidebar{display:none}nav,.hero,.main{padding:1.5rem}}
</style>
</head>
<body>
<nav>
  <div class="nav-brand">%s<span>.</span></div>
  <div class="nav-links">
    <a href="#">Ana Sayfa</a>
    <a href="#">Hakkımda</a>
    <a href="#">Arşiv</a>
  </div>
</nav>
<header class="hero">
  <div class="hero-label">Blog</div>
  <h1>%s</h1>
  <p>%s</p>
</header>
<div class="main">
  <div class="posts">%s</div>
  <aside class="sidebar">
    <div class="sidebar-box">
      <h3>Hakkımda</h3>
      <p style="opacity:.65;font-size:.9rem;line-height:1.6">%s</p>
    </div>
    <div class="sidebar-box">
      <h3>Etiketler</h3>
      <div><span class="tag">Teknoloji</span><span class="tag">Yazılım</span><span class="tag">Tasarım</span><span class="tag">Fikir</span></div>
    </div>
  </aside>
</div>
<footer><span>© 2026 %s</span><span>hPanel ile oluşturuldu</span></footer>
</body></html>`,
		e(cfg.SiteName), colorVars(cfg),
		e(cfg.SiteName),
		e(cfg.Tagline), e(cfg.Description),
		posts,
		e(cfg.Description),
		e(cfg.SiteName))
}

// GET /websites/wizard/templates
func WizardTemplates(c *fiber.Ctx) error {
	return utils.SendSuccess(c, []fiber.Map{
		{"id": "landing",   "name": "Landing Page",    "desc": "Hero bölüm, özellikler, CTA", "emoji": "🚀"},
		{"id": "portfolio", "name": "Portfolio",        "desc": "Projeler, hakkımda, iletişim", "emoji": "🎨"},
		{"id": "business",  "name": "Kurumsal",         "desc": "Hizmetler, istatistikler, iletişim", "emoji": "🏢"},
		{"id": "soon",      "name": "Yakında Geliyor",  "desc": "Geri sayım + e-posta kayıt", "emoji": "⏳"},
		{"id": "linkbio",   "name": "Link in Bio",      "desc": "Tüm linkleriniz tek sayfada", "emoji": "🔗"},
		{"id": "blog",      "name": "Blog",             "desc": "Yazılar, kategoriler, sidebar", "emoji": "📝"},
	})
}

// Suppress unused import warning
var _ = strings.TrimSpace
