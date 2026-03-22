package handlers

import (
	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/services"
	"github.com/panel/core/utils"
)

func GetSnapshot(c *fiber.Ctx) error {
	snapshot := services.GetMetrics()
	return utils.SendSuccess(c, snapshot)
}
