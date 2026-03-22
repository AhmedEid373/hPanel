package handlers

import (
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/config"
	"github.com/panel/core/database"
	"github.com/panel/core/dto"
	"github.com/panel/core/models"
	"github.com/panel/core/services"
	"github.com/panel/core/utils"
)

func Login(c *fiber.Ctx) error {
	var req dto.LoginRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid request body")
	}

	if req.Email == "" || req.Password == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "email and password required")
	}

	ip := c.IP()
	ua := c.Get("User-Agent")

	tokenResp, refreshToken, err := services.Login(req.Email, req.Password)
	if err != nil {
		database.DB.Create(&models.LoginLog{
			Email:     req.Email,
			IPAddress: ip,
			UserAgent: ua,
			Success:   false,
			Reason:    err.Error(),
		})
		return utils.SendError(c, fiber.StatusUnauthorized, err.Error())
	}

	database.DB.Create(&models.LoginLog{
		Email:     req.Email,
		IPAddress: ip,
		UserAgent: ua,
		Success:   true,
	})

	maxAge := 0 // session cookie — clears when browser closes
	if req.Remember {
		maxAge = int(config.C.JWTRefreshTTL.Seconds())
	}

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		HTTPOnly: true,
		Secure:   true,
		SameSite: "Lax",
		MaxAge:   maxAge,
		Path:     "/api/auth/refresh",
	})

	return utils.SendSuccess(c, tokenResp)
}

func Refresh(c *fiber.Ctx) error {
	refreshToken := c.Cookies("refresh_token")
	if refreshToken == "" {
		return utils.SendError(c, fiber.StatusUnauthorized, "missing refresh token")
	}

	newAccess, newRefresh, userInfo, err := services.RefreshTokens(refreshToken)
	if err != nil {
		return utils.SendError(c, fiber.StatusUnauthorized, err.Error())
	}

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    newRefresh,
		HTTPOnly: true,
		Secure:   true,
		SameSite: "Lax",
		MaxAge:   int(config.C.JWTRefreshTTL.Seconds()),
		Path:     "/api/auth/refresh",
	})

	return utils.SendSuccess(c, fiber.Map{"access_token": newAccess, "user": userInfo})
}

func Logout(c *fiber.Ctx) error {
	c.Cookie(&fiber.Cookie{
		Name:    "refresh_token",
		Value:   "",
		Expires: time.Now().Add(-1 * time.Hour),
		Path:    "/api/auth/refresh",
	})
	return utils.SendSuccess(c, fiber.Map{"message": "logged out"})
}

func GetLoginLogs(c *fiber.Ctx) error {
	var logs []models.LoginLog
	database.DB.Order("created_at desc").Limit(100).Find(&logs)
	return utils.SendSuccess(c, logs)
}
