package middleware

import (
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"
)

type loginAttempt struct {
	count    int
	lockedAt time.Time
	lastSeen time.Time
}

var (
	loginMu      sync.Mutex
	loginAttempts = make(map[string]*loginAttempt)
)

const (
	maxLoginAttempts = 10
	lockoutDuration  = 15 * time.Minute
	attemptWindow    = 10 * time.Minute
)

// LoginRateLimit blocks IPs that exceed maxLoginAttempts within attemptWindow.
func LoginRateLimit() fiber.Handler {
	// Cleanup goroutine
	go func() {
		for range time.Tick(5 * time.Minute) {
			loginMu.Lock()
			for ip, a := range loginAttempts {
				if time.Since(a.lastSeen) > lockoutDuration+attemptWindow {
					delete(loginAttempts, ip)
				}
			}
			loginMu.Unlock()
		}
	}()

	return func(c *fiber.Ctx) error {
		ip := c.IP()

		loginMu.Lock()
		a, ok := loginAttempts[ip]
		if !ok {
			a = &loginAttempt{}
			loginAttempts[ip] = a
		}

		// Lockout süresi dolmuşsa sıfırla
		if !a.lockedAt.IsZero() && time.Since(a.lockedAt) > lockoutDuration {
			a.count = 0
			a.lockedAt = time.Time{}
		}

		// Attempt window dışındaki denemeler sıfırlanır
		if time.Since(a.lastSeen) > attemptWindow && a.lockedAt.IsZero() {
			a.count = 0
		}

		locked := !a.lockedAt.IsZero() && time.Since(a.lockedAt) < lockoutDuration
		loginMu.Unlock()

		if locked {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"error":   "too many failed attempts, try again later",
			})
		}

		// Devam et, sonucu yakala
		err := c.Next()

		// Başarısız login (401) → sayacı artır
		if c.Response().StatusCode() == fiber.StatusUnauthorized {
			loginMu.Lock()
			a.count++
			a.lastSeen = time.Now()
			if a.count >= maxLoginAttempts {
				a.lockedAt = time.Now()
			}
			loginMu.Unlock()
		} else if c.Response().StatusCode() == fiber.StatusOK {
			// Başarılı login → sayacı sıfırla
			loginMu.Lock()
			delete(loginAttempts, ip)
			loginMu.Unlock()
		}

		return err
	}
}

// RecordFailedLogin allows auth handler to increment the counter manually.
func RecordFailedLogin(ip string) {
	loginMu.Lock()
	defer loginMu.Unlock()
	a, ok := loginAttempts[ip]
	if !ok {
		a = &loginAttempt{}
		loginAttempts[ip] = a
	}
	a.count++
	a.lastSeen = time.Now()
	if a.count >= maxLoginAttempts {
		a.lockedAt = time.Now()
	}
}

// ClearLoginAttempts clears the counter for an IP on successful login.
func ClearLoginAttempts(ip string) {
	loginMu.Lock()
	defer loginMu.Unlock()
	delete(loginAttempts, ip)
}
