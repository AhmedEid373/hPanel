package main

import (
	"fmt"
	"log"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/panel/core/config"
	"github.com/panel/core/database"
	"github.com/panel/core/middleware"
	"github.com/panel/core/routes"
	"github.com/panel/core/services"
)

func main() {
	config.Load()
	database.Init()
	services.MCResetStatus()

	// Start WebSocket hub
	go services.WSHub.Run()

	app := fiber.New(fiber.Config{
		ProxyHeader:           "X-Real-IP", // nginx'den gerçek IP al
		EnableTrustedProxyCheck: true,
		TrustedProxies:        []string{"127.0.0.1"},
		// Hata mesajlarında stack trace sızdırma
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			code := fiber.StatusInternalServerError
			if e, ok := err.(*fiber.Error); ok {
				code = e.Code
			}
			// 5xx hataları için generic mesaj (internal detayları sızdırma)
			msg := err.Error()
			if code >= 500 {
				msg = "internal server error"
			}
			return c.Status(code).JSON(fiber.Map{
				"success": false,
				"error":   msg,
			})
		},
		// Request body size limiti
		BodyLimit: 10 * 1024 * 1024, // 10MB
	})

	// Panic recovery
	app.Use(recover.New(recover.Config{
		EnableStackTrace: false, // prod'da stack trace yok
	}))

	// Request ID
	app.Use(middleware.RequestID())

	// Structured logging
	app.Use(logger.New(logger.Config{
		Format: "[${time}] ${status} ${method} ${path} ${ip} ${latency}\n",
	}))

	// CORS — sadece izinli origin'ler
	corsOrigins := config.C.CORSOrigins
	if corsOrigins == "*" {
		corsOrigins = "https://panel.bilgicoderteam.tr"
	}
	app.Use(cors.New(cors.Config{
		AllowOrigins:     corsOrigins,
		AllowHeaders:     "Origin, Content-Type, Accept, Authorization",
		AllowMethods:     "GET, POST, PUT, DELETE, OPTIONS",
		AllowCredentials: true,
		MaxAge:           3600,
	}))

	// Global rate limiter — IP başına dakikada 300 istek
	app.Use(limiter.New(limiter.Config{
		Max:               300,
		Expiration:        1 * time.Minute,
		LimitReached: func(c *fiber.Ctx) error {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"error":   "too many requests",
			})
		},
	}))

	// Security headers middleware
	app.Use(middleware.SecurityHeaders())

	// Register all routes
	routes.Register(app)

	// Static files (JS, CSS, images)
	app.Static("/", "../frontend/dist", fiber.Static{
		Compress: true,
	})

	// SPA fallback - serve index.html for non-API routes
	app.Get("/*", func(c *fiber.Ctx) error {
		return c.SendFile("../frontend/dist/index.html")
	})

	// Sadece localhost'a bind — nginx dışından erişim engelli
	addr := fmt.Sprintf("127.0.0.1:%s", config.C.ServerPort)
	log.Printf("Panel running on http://%s", addr)
	log.Fatal(app.Listen(addr))
}
