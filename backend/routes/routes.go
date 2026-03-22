package routes

import (
	"time"

	wscontrib "github.com/gofiber/contrib/websocket"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"github.com/panel/core/handlers"
	"github.com/panel/core/middleware"
)

func Register(app *fiber.App) {
	api := app.Group("/api")

	// Login rate limit: 5 deneme / 10 dakika (IP bazlı)
	loginLimiter := limiter.New(limiter.Config{
		Max:        5,
		Expiration: 10 * time.Minute,
		KeyGenerator: func(c *fiber.Ctx) string {
			return c.IP()
		},
		LimitReached: func(c *fiber.Ctx) error {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"error":   "Çok fazla giriş denemesi. 10 dakika sonra tekrar deneyin.",
			})
		},
	})

	// Auth routes (public)
	auth := api.Group("/auth")
	auth.Post("/login", loginLimiter, handlers.Login)
	auth.Post("/refresh", handlers.Refresh)
	auth.Post("/logout", handlers.Logout)

	// Protected routes
	protected := api.Group("", middleware.Auth())

	// Dashboard
	protected.Get("/dashboard/snapshot", handlers.GetSnapshot)

	// WebSocket
	protected.Get("/ws", wscontrib.New(handlers.WSHandler))

	// Profile (own user)
	protected.Get("/me", handlers.GetProfile)
	protected.Put("/me", handlers.UpdateProfile)
	protected.Put("/me/password", handlers.ChangePassword)

	// User management (admin only)
	users := protected.Group("/users", middleware.RequireRole("admin"))
	users.Get("/", handlers.GetUsers)
	users.Post("/", handlers.CreateUser)
	users.Get("/:id", handlers.GetUser)
	users.Put("/:id", handlers.UpdateUser)
	users.Delete("/:id", handlers.DeleteUser)

	// Files (admin only)
	protected.Get("/files/list", middleware.RequireRole("admin"), handlers.FilesList)
	protected.Get("/files/read", middleware.RequireRole("admin"), handlers.FilesRead)
	protected.Post("/files/write", middleware.RequireRole("admin"), handlers.FilesWrite)
	protected.Post("/files/mkdir", middleware.RequireRole("admin"), handlers.FilesMkdir)
	protected.Delete("/files", middleware.RequireRole("admin"), handlers.FilesDelete)
	protected.Post("/files/rename", middleware.RequireRole("admin"), handlers.FilesRename)
	protected.Get("/files/download", middleware.RequireRole("admin"), handlers.FilesDownload)
	protected.Post("/files/upload", middleware.RequireRole("admin"), handlers.FilesUpload)

	// Terminal (admin only)
	protected.Get("/terminal/ws", middleware.RequireRole("admin"), wscontrib.New(handlers.TerminalHandler))

	// Software / Services (admin only)
	sw := protected.Group("/software", middleware.RequireRole("admin"))
	sw.Get("/services", handlers.GetServices)
	sw.Post("/services/:name/:action", handlers.ServiceAction)
	sw.Get("/services/:name/logs", handlers.GetServiceLogs)
	sw.Get("/installable", handlers.GetInstallable)
	sw.Post("/install/:id", handlers.InstallPackage)
	sw.Get("/install/:id/status", handlers.GetInstallStatus)

	// Network tools (admin only)
	protected.Get("/stats/ping", middleware.RequireRole("admin"), handlers.PingHost)
	protected.Get("/stats/speedtest", middleware.RequireRole("admin"), handlers.SpeedTest)

	// Security (admin only)
	sec := protected.Group("/security", middleware.RequireRole("admin"))
	sec.Get("/login-logs", handlers.GetLoginLogs)
	sec.Get("/firewall", handlers.GetFirewall)
	sec.Post("/firewall/rule", handlers.AddFirewallRule)
	sec.Delete("/firewall/rule/:num", handlers.DeleteFirewallRule)
	sec.Post("/firewall/toggle", handlers.FirewallEnable)
	sec.Get("/fail2ban", handlers.GetFail2ban)
	sec.Get("/logins", handlers.GetRecentLogins)
	sec.Get("/processes", handlers.GetProcesses)

	// Websites / Nginx (admin only)
	web := protected.Group("/websites", middleware.RequireRole("admin"))
	web.Get("/", handlers.ListWebsites)
	web.Post("/", handlers.CreateWebsite)
	web.Get("/:id", handlers.GetWebsite)
	web.Delete("/:id", handlers.DeleteWebsite)
	web.Post("/:id/toggle", handlers.ToggleWebsite)
	web.Post("/:id/ssl", handlers.RequestSSL)
	web.Get("/:id/logs", handlers.GetWebsiteLogs)
	web.Get("/:id/config", handlers.GetWebsiteConfig)
	web.Put("/:id/config", handlers.SaveWebsiteConfig)
	web.Get("/:id/ping", handlers.CheckWebsiteOnline)
	web.Get("/wizard/templates", handlers.WizardTemplates)
	web.Post("/wizard/preview", handlers.WizardPreview)
	web.Post("/wizard/create", handlers.WizardCreate)

	// Settings (admin only)
	settings := protected.Group("/settings", middleware.RequireRole("admin"))
	settings.Get("/", handlers.GetSettings)
	settings.Put("/", handlers.UpdateSettings)
	settings.Get("/system-info", handlers.GetSystemInfo)
	settings.Get("/timezones", handlers.GetTimezones)
	settings.Post("/test-backup", handlers.TestBackupPath)

	// DNS Yönetimi - cPanel Ajan (admin only)
	dns := protected.Group("/dns", middleware.RequireRole("admin"))
	dns.Get("/status", handlers.DNSAgentStatus)
	dns.Get("/domains", handlers.DNSListDomains)
	dns.Get("/records", handlers.DNSListRecords)
	dns.Post("/records", handlers.DNSAddRecord)
	dns.Delete("/records", handlers.DNSDeleteRecord)

	// Pterodactyl (admin only)
	protected.Get("/pterodactyl/status", middleware.RequireRole("admin"), handlers.PteroStatus)
	protected.Post("/pterodactyl/install", middleware.RequireRole("admin"), handlers.PteroInstall)
	protected.Post("/pterodactyl/reset", middleware.RequireRole("admin"), handlers.PteroReset)
	protected.Get("/pterodactyl/console", wscontrib.New(handlers.PteroConsoleWS))

	// Minecraft server management (admin only)
	mc := protected.Group("/mc", middleware.RequireRole("admin"))
	mc.Get("/servers", handlers.MCListServers)
	mc.Post("/servers", handlers.MCCreateServer)
	mc.Get("/servers/:id", handlers.MCGetServer)
	mc.Put("/servers/:id", handlers.MCUpdateServer)
	mc.Delete("/servers/:id", handlers.MCDeleteServer)
	mc.Post("/servers/:id/action/:action", handlers.MCServerAction)
	mc.Post("/servers/:id/command", handlers.MCSendCommandHTTP)
	mc.Post("/servers/:id/jar/upload", handlers.MCUploadJar)
	mc.Post("/servers/:id/jar/download", handlers.MCDownloadJar)
	mc.Get("/servers/:id/plugins", handlers.MCListPlugins)
	mc.Post("/servers/:id/plugins", handlers.MCUploadPlugin)
	mc.Delete("/servers/:id/plugins/:name", handlers.MCDeletePlugin)
	mc.Get("/servers/:id/backups", handlers.MCListBackups)
	mc.Post("/servers/:id/backups", handlers.MCCreateBackup)
	mc.Get("/servers/:id/backups/:name", handlers.MCDownloadBackup)
	mc.Delete("/servers/:id/backups/:name", handlers.MCDeleteBackup)
	mc.Get("/servers/:id/properties", handlers.MCGetProperties)
	mc.Put("/servers/:id/properties", handlers.MCUpdateProperties)
	mc.Get("/servers/:id/players", handlers.MCGetPlayersHTTP)
	mc.Get("/servers/:id/console", wscontrib.New(handlers.MCConsoleWS))
	mc.Post("/servers/:id/world/upload", handlers.MCUploadWorld)

	// Mail management (admin only)
	mail := protected.Group("/mail", middleware.RequireRole("admin"))
	mail.Get("/domains", handlers.GetMailDomains)
	mail.Post("/domains", handlers.CreateMailDomain)
	mail.Get("/domains/:id", handlers.GetMailDomain)
	mail.Delete("/domains/:id", handlers.DeleteMailDomain)

	mail.Get("/domains/:id/accounts", handlers.GetMailAccounts)
	mail.Post("/domains/:id/accounts", handlers.CreateMailAccount)
	mail.Put("/domains/:id/accounts/:aid", handlers.UpdateMailAccount)
	mail.Delete("/domains/:id/accounts/:aid", handlers.DeleteMailAccount)

	mail.Get("/domains/:id/forwarders", handlers.GetMailForwarders)
	mail.Post("/domains/:id/forwarders", handlers.CreateMailForwarder)
	mail.Delete("/domains/:id/forwarders/:fid", handlers.DeleteMailForwarder)
}
